/** How long a browser wallet may take to show its connect prompt before the page stops waiting. */
export const CONNECT_TIMEOUT_MS = 30_000;

export const WALLET_SILENT =
  'Your wallet did not answer. Open it from the browser toolbar (its prompt may be waiting there or in another window), then try again.';

/** Thrown when a wallet never answers a request: the button can be pressed again. */
export class WalletSilent extends Error {
  constructor() {
    super(WALLET_SILENT);
  }
}

/** `p`, or a `WalletSilent` after `ms`. `p` keeps running: a late answer still connects the wallet. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new WalletSilent()), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/** A wallet's answer that an earlier request of this site still waits for the user (EIP-1193 -32002). */
export function isRequestPending(e: unknown): boolean {
  const code = (e as { code?: number } | null)?.code;
  const m = e instanceof Error ? e.message : String(e);
  return code === -32002 || /already pending|resource not available/i.test(m);
}

/** The error for a wallet that lacks `symbol` for a tip. A testnet names the token it pays with, because zERC20's
 * test networks wrap their own test tokens, not Circle's (a wallet full of Circle's test USDC shows 0 here). */
export function notEnoughText(o: { held: string; symbol: string; testnet: boolean; underlying: string; chainName: string }): string {
  const base = `Your wallet holds ${o.held} ${o.symbol}: not enough for this tip.`;
  return o.testnet ? `${base} On ${o.chainName}, zERC20 takes its own test ${o.symbol} at ${o.underlying}.` : base;
}

/** The error for a WalletConnect wallet that did not allow the tip's chain for this connection. */
export const chainNotApprovedText = (chainName: string) =>
  `Your wallet did not allow ${chainName} for this connection. Pick another network, or tip with another wallet.`;
