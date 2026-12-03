import { type Connector, createConfig, http, injected, useConnectors } from 'wagmi';
import { connect, getAccount, getWalletClient } from 'wagmi/actions';
import { type Address, type Chain, type PublicClient, type WalletClient, createPublicClient, http as viemHttp } from 'viem';
import { arbitrum, arbitrumSepolia, base, baseSepolia, bsc, bscTestnet, mainnet, polygon, polygonAmoy, sepolia } from 'viem/chains';

const CHAINS = [mainnet, base, arbitrum, bsc, polygon, sepolia, baseSepolia, arbitrumSepolia, bscTestnet, polygonAmoy] as const;

/** Browser wallets: each one that announces itself (EIP-6963), and `window.ethereum` for one that does not. */
export const wagmiConfig = createConfig({
  chains: CHAINS,
  connectors: [injected()],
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

/** `connector` connected, as a viem client with its account. */
export async function connectWallet(connector: Connector): Promise<Wc> {
  const current = getAccount(wagmiConfig);
  if (current.connector?.uid !== connector.uid || current.status !== 'connected') await connect(wagmiConfig, { connector });
  const wc = await getWalletClient(wagmiConfig, { connector });
  return wc as Wc;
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
