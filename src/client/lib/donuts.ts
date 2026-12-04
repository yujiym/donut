/**
 * What one 🍩 costs, the same for every creator (docs/design.md#tip-amounts): a creator's own presets would point
 * every tip of that size to them. Keyed by the paying symbol, so a token on every chain costs the same.
 */
const DONUT_PRICE: Record<string, number> = { USDC: 2, JPYC: 300 };

export const DONUT_COUNTS = [1, 3, 5] as const;

/** The price of `count` donuts in `symbol`, or undefined when the table does not list the token. */
export function donutAmount(symbol: string, count: number): string | undefined {
  const price = DONUT_PRICE[symbol];
  return price === undefined ? undefined : String(price * count);
}

/** How many donuts `amount` is, when it is a whole number of them. */
export function donutCount(symbol: string, amount: string): number | undefined {
  const price = DONUT_PRICE[symbol];
  const n = Number(amount) / (price ?? NaN);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** `🍩×3` for an amount that is a whole number of donuts, else empty: other amounts read better as themselves. */
export function donutBadge(symbol: string, amount: string): string {
  const n = donutCount(symbol, amount);
  return n ? `🍩×${n}` : '';
}
