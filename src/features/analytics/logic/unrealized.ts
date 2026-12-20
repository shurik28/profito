/**
 * Market price vs. money actually earned.
 *
 * The market price of a property is the owner's own estimate of what it is worth today. It is
 * useful to see whether an object is getting more expensive, but it is not money the owner has
 * received, so it never counts as profit. Profit is rent minus expenses only.
 */

type PriceFields = {
  estimated_value?: number | string | null;
  current_value?: number | string | null;
  purchase_price?: number | string | null;
};

/** Latest market price the owner entered; falls back to the purchase price. */
export function marketValue(p: PriceFields): number {
  return Number(p.estimated_value ?? p.current_value ?? p.purchase_price ?? 0);
}

/** Unrealized gain: market price minus the money put in. Not income, not profit. */
export function unrealizedGain(market: number, invested: number) {
  const gain = market - invested;
  return { gain, pct: invested > 0 ? (gain / invested) * 100 : 0 };
}
