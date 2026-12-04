import { type Connector, createConfig, http, injected, useConnectors } from 'wagmi';
import { walletConnect } from 'wagmi/connectors';
import { connect, disconnect, getAccount, getWalletClient } from 'wagmi/actions';
import { CONNECT_TIMEOUT_MS, withTimeout } from './walletHelp';
import { type Address, type Chain, type PublicClient, type WalletClient, createPublicClient, http as viemHttp } from 'viem';
import { arbitrum, arbitrumSepolia, base, baseSepolia, bsc, bscTestnet, mainnet, polygon, polygonAmoy, sepolia } from 'viem/chains';

const CHAINS = [mainnet, base, arbitrum, bsc, polygon, sepolia, baseSepolia, arbitrumSepolia, bscTestnet, polygonAmoy] as const;

/** donut's Reown Cloud project for WalletConnect. Public: Reown only serves it on the domains allowed there. */
const WC_PROJECT_ID = import.meta.env.VITE_WC_PROJECT_ID ?? 'b1e44793205903098acf384e0e4bdc0a';

/**
 * Browser wallets: each one that announces itself (EIP-6963), and `window.ethereum` for one that does not.
 * WalletConnect for tippers whose wallet is a phone app.
 */
export const wagmiConfig = createConfig({
  chains: CHAINS,
  connectors: [
    injected(),
    ...(typeof window !== 'undefined'
      ? [walletConnect({
          projectId: WC_PROJECT_ID,
          metadata: { name: 'donut', description: 'Private tips on zERC20', url: location.origin, icons: [`${location.origin}/donut.svg`] },
        })]
      : []),
  ],
  transports: Object.fromEntries(CHAINS.map((c) => [c.id, http()])) as Record<(typeof CHAINS)[number]['id'], ReturnType<typeof http>>,
});

export type Wc = WalletClient & { account: { address: Address } };

export function chainById(id: bigint | number): Chain {
  const c = CHAINS.find((x) => x.id === Number(id));
  if (!c) throw new Error(`unsupported chain ${id}`);
  return c;
}

/** The wallets to offer: the ones that announced themselves, or else the generic injected one if a page has it. */
export function useWallets(): readonly Connector[] {
  const all = useConnectors();
  const announced = all.filter((c) => c.type === 'injected' && c.id !== 'injected');
  if (announced.length) return announced;
  return typeof window !== 'undefined' && window.ethereum ? all.filter((c) => c.id === 'injected') : [];
}

/** WalletConnect: offered to tippers next to their browser wallets. */
export function useWalletConnect(): Connector | undefined {
  return useConnectors().find((c) => c.type === 'walletConnect');
}

/**
 * `connector` connected, as a viem client with its account. A browser wallet that shows no prompt for
 * `CONNECT_TIMEOUT_MS` ends in `WalletSilent`, so the page can be used again; WalletConnect waits while its QR is up.
 */
export async function connectWallet(connector: Connector): Promise<Wc> {
  const current = getAccount(wagmiConfig);
  if (current.connector?.uid !== connector.uid || current.status !== 'connected') {
    const connecting = connect(wagmiConfig, { connector });
    await (connector.type === 'walletConnect' ? connecting : withTimeout(connecting, CONNECT_TIMEOUT_MS));
  } else if (connector.type !== 'walletConnect') {
    // A reconnect only read `eth_accounts`. In the widget's iframe a wallet can answer that for donut's origin yet
    // refuse to sign for the page around it (Rabby: 4100, "not authorized"), so ask once more: a wallet that already
    // allows this page answers at once, one that does not shows its connect prompt.
    const provider = (await connector.getProvider()) as { request: (a: { method: string }) => Promise<unknown> };
    await withTimeout(provider.request({ method: 'eth_requestAccounts' }), CONNECT_TIMEOUT_MS);
  }
  const wc = await getWalletClient(wagmiConfig, { connector });
  return wc as Wc;
}

/** The chains a WalletConnect wallet allowed for this session; `null` for a wallet that can be asked to switch. */
export async function approvedChains(connector: Connector): Promise<number[] | null> {
  if (connector.type !== 'walletConnect') return null;
  const provider = (await connector.getProvider()) as { session?: { namespaces?: Record<string, { accounts?: string[]; chains?: string[] }> } };
  const ns = provider.session?.namespaces?.eip155;
  if (!ns) return null;
  // `eip155:<id>` in `chains`, or `eip155:<id>:<address>` in `accounts`.
  const ids = [...(ns.chains ?? []), ...(ns.accounts ?? [])].map((c) => Number(c.split(':')[1]));
  return [...new Set(ids.filter((id) => Number.isInteger(id)))];
}

/** Ends a WalletConnect session, so the next try opens a new one (and the wallet is asked for its chains again). */
export async function endSession(connector: Connector) {
  await disconnect(wagmiConfig, { connector }).catch(() => {});
}

export async function ensureChain(wc: WalletClient, chainId: bigint) {
  const chain = chainById(chainId);
  if ((await wc.getChainId()) === chain.id) return chain;
  try {
    await wc.switchChain({ id: chain.id });
  } catch (e) {
    // 4902: the wallet does not know the chain yet.
    if ((e as { code?: number }).code === 4902 || /4902|Unrecognized chain/i.test(String(e))) {
      await wc.addChain({ chain });
      await wc.switchChain({ id: chain.id });
    } else throw e;
  }
  return chain;
}

export function publicClient(chainId: bigint, rpcUrls: string[]): PublicClient {
  return createPublicClient({ chain: chainById(chainId), transport: viemHttp(rpcUrls[0]) });
}

declare global {
  interface Window {
    ethereum?: unknown;
  }
}
