import {
  NATIVE,
  type Network,
  type Token,
  Wallet,
  WalletError,
  accountId,
  networkFromJson,
  seedFromSignature,
} from '@zerc20/wallet-sdk';
import { type Address, type Hex, type WalletClient, bytesToHex, concatHex, erc20Abi, formatUnits, hexToBytes, isAddressEqual, parseUnits } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { type TipMessage, WRAP_CALLDATA_BYTES, deriveMsgKey, openTipMessage } from '../../shared/seal';
import { api } from './api';
import { chainById, ensureChain, publicClient } from './eth';
import { chainNotApprovedText, isRequestPending, notEnoughText } from './walletHelp';
import { authenticatePasskey, passkeyAccount, prfOutput, recoveryPhrase, seedFromPhrase, unlockPasskey } from './passkey';
import { idbGet, idbSet, persistAt } from './idb';
import { remember } from './remember';

export { accountId };
export type { Token };

let networkP: Promise<Network> | null = null;
export function loadNetwork(): Promise<Network> {
  networkP ??= api
    .config()
    .then(({ networkUrl }) => fetch(networkUrl))
    .then((r) => r.text())
    .then(networkFromJson);
  return networkP;
}

export const tokenKey = (t: Pick<Token, 'chainId' | 'symbol'>) => `${t.chainId}:${t.symbol}`;

export const CHAIN_NAMES: Record<string, string> = {
  '1': 'Ethereum',
  '8453': 'Base',
  '42161': 'Arbitrum',
  '56': 'BNB Chain',
  '137': 'Polygon',
  '11155111': 'Sepolia',
  '84532': 'Base Sepolia',
  '421614': 'Arbitrum Sepolia',
  '97': 'BNB Testnet',
  '80002': 'Polygon Amoy',
};

/** What a tipper pays with: the underlying asset's symbol (zUSDC is paid in USDC). */
export const payingSymbol = (t: Token) => t.symbol.replace(/^z/, '');
export const tokenLabel = (t: Token) => `${payingSymbol(t)} on ${CHAIN_NAMES[String(t.chainId)] ?? t.chainId}`;
export const fmt = (amount: bigint, t: Token) => `${formatUnits(amount, t.decimals)} ${payingSymbol(t)}`;

export function errorText(e: unknown): string {
  if (e instanceof WalletError) {
    const known: Partial<Record<string, string>> = {
      'user-rejected': 'You declined it in your wallet.',
      'insufficient-funds': 'Not enough funds for this amount.',
      'wallet-in-use': 'This wallet is open in another tab.',
      unavailable: 'A zERC20 service did not answer. Try again in a moment.',
      'recipient-not-registered': 'This creator has not finished setting up zERC20.',
    };
    return known[e.code] ?? `${e.code}: ${e.message}`;
  }
  const m = e instanceof Error ? e.message : String(e);
  if (/User rejected|denied/i.test(m)) return 'You declined it in your wallet.';
  // WalletConnect refuses, before the wallet sees it, a switch to a chain the session lacks (and the add that follows).
  if (/not approved for this session|request\(\) method: wallet_addEthereumChain/i.test(m)) return chainNotApprovedText('this network');
  if ((e as { code?: number } | null)?.code === 4100 || /not been authorized by the user/i.test(m))
    return 'Your wallet has not allowed this site yet. Press the button again and approve the connection in your wallet.';
  if (isRequestPending(e)) return 'A request from this page is already waiting in your wallet. Open it from the browser toolbar to answer it.';
  return m.split('\n')[0] ?? m;
}

// ---------------------------------------------------------------------------------------------------------------------
// Tipper: a throwaway zERC20 account per browser. It holds nothing and signs nothing on chain: it only finds the
// creator's fresh burn address and tells them about the payment in storage. The tipper's own wallet sends the
// approve + wrap, so no signature for a seed is asked of them.

let tipperP: Promise<Wallet> | null = null;
async function tipperWallet(): Promise<Wallet> {
  tipperP ??= (async () => {
    const network = await loadNetwork();
    let key = await idbGet<{ privateKey: Hex; seed: Uint8Array }>('tipper:key');
    if (!key) {
      key = { privateKey: generatePrivateKey(), seed: crypto.getRandomValues(new Uint8Array(32)) };
      await idbSet('tipper:key', key);
    }
    return Wallet.open({
      network,
      account: privateKeyToAccount(key.privateKey),
      seed: key.seed,
      persist: persistAt('tipper:state'),
      take: true,
    });
  })().catch((e) => {
    tipperP = null;
    throw e;
  });
  return tipperP;
}

/** Starts the tipper's account in the background, as a tip form opens. */
export const warmTipper = () => void tipperWallet().catch(() => {});

export type TipStep = 'preparing' | 'burn-address' | 'switch-chain' | 'approve' | 'wrap' | 'confirming' | 'done';

/** What a link can take: tips are donations, so only stablecoins, whose value a tipper and creator both read the same. */
export const ACCEPTED_SYMBOLS = ['USDC', 'JPYC'];

/** The tokens a link can take, on every chain the network has them, read without the creator's wallet (through the
 * throwaway account). */
export const acceptedTokens = async (): Promise<Token[]> =>
  (await (await tipperWallet()).tokens()).filter((t) => ACCEPTED_SYMBOLS.includes(payingSymbol(t)));

export async function tokensOf(keys: string[]): Promise<Token[]> {
  const w = await tipperWallet();
  const all = w.tokens();
  return keys.map((k) => all.find((t) => tokenKey(t) === k)).filter((t): t is Token => !!t);
}

/** Pays `amount` (decimal text) of `token` to `creator` privately: into a fresh burn address of theirs. */
/** The wrap was sent, but its receipt did not come (the wait timed out, or the RPC failed): the tip may still land, so
 * sending again could pay twice, into another fresh burn address. `waitForTip` asks about the same transaction. */
export class TipPending extends Error {
  constructor(
    readonly hash: Hex,
    readonly chainId: Token['chainId'],
  ) {
    super('Your tip was sent and is still confirming.');
    this.name = 'TipPending';
  }
}

/** The outcome of a pending tip's own transaction: its hash once mined, or the same `TipPending` while it is not known. */
export async function waitForTip(pending: TipPending): Promise<Hex> {
  const network = await loadNetwork();
  const chainCfg = network.chains.find((c) => c.chainId === pending.chainId);
  if (!chainCfg) throw pending;
  const receipt = await publicClient(pending.chainId, chainCfg.rpcUrls)
    .waitForTransactionReceipt({ hash: pending.hash, timeout: 30_000 })
    .catch(() => {
      throw pending;
    });
  if (receipt.status !== 'success') throw new Error(`Transaction ${pending.hash} reverted`);
  return pending.hash;
}

export async function sendTip(opts: {
  wc: WalletClient & { account: { address: Address } };
  creator: Address;
  token: Token;
  amount: string;
  /** A sealed tip message, appended to the wrap call's calldata, where the contract ignores it. */
  message?: Uint8Array;
  onStep: (s: TipStep) => void;
}): Promise<Hex> {
  const { wc, token, onStep } = opts;
  const amount = parseUnits(opts.amount, token.decimals);
  const network = await loadNetwork();
  const chainCfg = network.chains.find((c) => c.chainId === token.chainId);
  if (!chainCfg) throw new Error('This network does not have that chain');
  const pc = publicClient(token.chainId, chainCfg.rpcUrls);
  const payer = wc.account.address;

  const native = isAddressEqual(token.underlying, NATIVE);
  const balance = native
    ? await pc.getBalance({ address: payer })
    : await pc.readContract({ address: token.underlying, abi: erc20Abi, functionName: 'balanceOf', args: [payer] });
  if (balance < amount) {
    const chain = chainById(token.chainId);
    throw new Error(notEnoughText({
      held: formatUnits(balance, token.decimals),
      symbol: payingSymbol(token),
      testnet: !!chain.testnet,
      underlying: token.underlying,
      chainName: CHAIN_NAMES[String(token.chainId)] ?? chain.name,
    }));
  }

  onStep('preparing');
  const tipper = await tipperWallet();
  const txs = await tipper.depositTransactions({
    token,
    amount,
    to: accountId(opts.creator),
    onStep: (s) => s === 'burn-address' && onStep('burn-address'),
  });

  onStep('switch-chain');
  const chain = await ensureChain(wc, token.chainId);
  let last: Hex = '0x';
  for (const [i, tx] of txs.entries()) {
    const isWrap = i === txs.length - 1;
    onStep(isWrap ? 'wrap' : 'approve');
    // Only a plain wrap(uint256,address) gets the message: anything else, we leave as the SDK made it.
    const data =
      isWrap && opts.message && (tx.data.length - 2) / 2 === WRAP_CALLDATA_BYTES
        ? concatHex([tx.data, bytesToHex(opts.message)])
        : tx.data;
    const hash = await wc.sendTransaction({ account: payer, chain, to: tx.to, data, value: tx.value });
    last = hash;
    onStep('confirming');
    // Once the wrap is out, a failed wait does not mean a failed tip: it can still be mined (formal/tipSend.qnt).
    const wait = pc.waitForTransactionReceipt({ hash });
    const receipt = isWrap ? await wait.catch(() => { throw new TipPending(hash, token.chainId); }) : await wait;
    if (receipt.status !== 'success') throw new Error(`Transaction ${hash} reverted`);
  }
  onStep('done');
  return last;
}

// ---------------------------------------------------------------------------------------------------------------------
// Creator: a browser wallet or a local account unlocked by a passkey.

export interface CreatorSession {
  /** How it was opened: a browser wallet, a passkey, or the recovery phrase typed in. */
  kind: 'browser' | 'passkey' | 'phrase';
  signMessage: (message: string) => Promise<Hex>;
  /** The 24 words that reopen this account, after the passkey is asked again. Only for passkey accounts: a browser
   * wallet's own backup restores it, and a phrase session already has its words. */
  recoveryPhrase?: () => Promise<string>;
  wallet: Wallet;
  address: Address;
  msgKey: ReturnType<typeof deriveMsgKey>;
}

/** How a creator account may be opened: `remember` keeps it for the dashboard's next visit (lib/remember.ts). */
export interface OpenOptions {
  remember?: boolean;
}

export async function openPasskeyCreator(create = false, opts: OpenOptions = {}): Promise<CreatorSession> {
  const networkP = loadNetwork();
  const { seed, credentialId } = await unlockPasskey(networkP, create);
  return passkeySession(networkP, seed, credentialId, opts);
}

/** A passkey account from its seed: one just unlocked, or one remembered. Spends still ask the passkey again. */
export async function passkeySession(
  networkP: Promise<Network>, seed: Uint8Array, credentialId: ArrayBuffer, opts: OpenOptions = {},
): Promise<CreatorSession> {
  const account = passkeyAccount(seed);
  // Asks the same passkey again (in the click that needs it) and checks it still opens this account.
  const reunlock = async () => {
    const prf = prfOutput(await authenticatePasskey(credentialId));
    const { storage } = await networkP;
    const { CanisterClient, fetchPasskeySeed } = await import('@zerc20/storage-sdk');
    const client = await CanisterClient.connect(storage.host, storage.canisterId);
    const unlocked = (await fetchPasskeySeed(client, prf)) ?? prf;
    if (!isAddressEqual(passkeyAccount(unlocked).address, account.address)) {
      throw new Error('This passkey now opens a different account. Reconnect to continue.');
    }
    return unlocked;
  };
  // The first unlock has already happened (in the click, or it was remembered). Later spends authenticate the same passkey again.
  let initial: Uint8Array | null = seed;
  const wallet = await Wallet.open({
    network: await networkP,
    account,
    seed: async () => {
      if (!initial) return reunlock();
      const value = initial;
      initial = null;
      return value;
    },
    persist: persistAt(`creator:${account.address.toLowerCase()}`),
    take: true,
  });
  if (opts.remember) await remember({ kind: 'passkey', address: account.address, seed, credentialId });
  return {
    kind: 'passkey', wallet, address: account.address, msgKey: deriveMsgKey(seed),
    signMessage: (message) => account.signMessage({ message }),
    recoveryPhrase: async () => recoveryPhrase(await reunlock()),
  };
}

/** The account a recovery phrase holds, opened without its passkey: the way back when the passkey is lost. */
export function openPhraseCreator(phrase: string, opts: OpenOptions = {}): Promise<CreatorSession> {
  return phraseSession(seedFromPhrase(phrase), opts);
}

/** A recovery-phrase account from its seed: one just typed in, or one remembered. */
export async function phraseSession(seed: Uint8Array, opts: OpenOptions = {}): Promise<CreatorSession> {
  const account = passkeyAccount(seed);
  const wallet = await Wallet.open({
    network: await loadNetwork(),
    account,
    seed,
    persist: persistAt(`creator:${account.address.toLowerCase()}`),
    take: true,
  });
  if (opts.remember) await remember({ kind: 'phrase', address: account.address, seed });
  return { kind: 'phrase', wallet, address: account.address, msgKey: deriveMsgKey(seed), signMessage: (message) => account.signMessage({ message }) };
}

/** A browser wallet's account. `seed`, remembered for this address, skips the signature that derives it. */
export async function openCreator(
  wc: WalletClient & { account: { address: Address } }, opts: OpenOptions & { seed?: Uint8Array } = {},
): Promise<CreatorSession> {
  const network = await loadNetwork();
  const address = wc.account.address;
  let seed = opts.seed;
  if (!seed) {
    const fpKey = `donut:fingerprint:${address.toLowerCase()}`;
    const expected = (localStorage.getItem(fpKey) as Hex | null) ?? undefined;
    const derived = await seedFromSignature(wc, expected);
    localStorage.setItem(fpKey, derived.fingerprint);
    seed = derived.seed;
  }
  const wallet = await Wallet.open({
    network,
    walletClient: wc,
    seed,
    persist: persistAt(`creator:${address.toLowerCase()}`),
    take: true,
  });
  if (opts.remember) await remember({ kind: 'browser', address, seed });
  return {
    kind: 'browser', wallet, address, msgKey: deriveMsgKey(seed),
    signMessage: (message) => wc.signMessage({ account: address, message }),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Messages: read from the calldata of the transactions that paid the creator's own burn addresses. Only the creator
// knows which deposits are theirs, so nothing has to be scanned or tried.

export interface ReceivedMessage extends TipMessage {
  id: string;
  amount: string;
  at: Date | null;
}

const MSG_CACHE = 'donut:messages:';

export async function readMessages(session: CreatorSession): Promise<ReceivedMessage[]> {
  const network = await loadNetwork();
  const cacheKey = MSG_CACHE + session.address.toLowerCase();
  const cache: Record<string, (TipMessage & { amount: string; at: string | null }) | null> = JSON.parse(
    localStorage.getItem(cacheKey) ?? '{}',
  );
  const incoming = session.wallet.activity().filter((a) => (a.kind === 'deposited' || a.kind === 'received') && a.burnAddress);
  for (const a of incoming) {
    if (a.id in cache) continue;
    let input: Hex;
    let at: Date | null;
    try {
      const tx = await session.wallet.transaction(a);
      const cfg = network.chains.find((c) => c.chainId === a.token.chainId);
      if (!tx || !cfg) continue; // not on chain yet: try again next time
      input = (await publicClient(a.token.chainId, cfg.rpcUrls).getTransaction({ hash: tx.hash })).input;
      at = tx.at ?? a.at;
    } catch {
      continue; // an RPC failed: try again next time, rather than remembering "no message"
    }
    const tail = hexToBytes(input).subarray(WRAP_CALLDATA_BYTES);
    let m: TipMessage | null = null;
    try {
      if (tail.length) m = openTipMessage(tail, session.msgKey.secret);
    } catch {
      // not a message sealed to us
    }
    cache[a.id] = m && { ...m, amount: fmt(a.amount, a.token), at: at?.toISOString() ?? null };
  }
  localStorage.setItem(cacheKey, JSON.stringify(cache));
  return Object.entries(cache)
    .filter((e): e is [string, TipMessage & { amount: string; at: string | null }] => !!e[1])
    .map(([id, m]) => ({ id, text: m.text, from: m.from, amount: m.amount, at: m.at ? new Date(m.at) : null }))
    .sort((x, y) => (y.at?.getTime() ?? 0) - (x.at?.getTime() ?? 0));
}
