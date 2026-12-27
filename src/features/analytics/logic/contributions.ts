/**
 * Money the owner moves in or out of an asset (a top-up, a withdrawal) is not profit.
 * It is stored as a dated transaction and fed to the growth calculation as a contribution,
 * so a bigger balance only counts as earned when it grew by itself.
 */
import type { Flow } from "./growth";

/** Transaction categories used for the owner's own money moves. */
export const TOP_UP = "top_up";
export const WITHDRAW = "withdraw";

export type MoneyMove = {
  /** invest_buy = money put in, invest_sell = money taken out. */
  type: "invest_buy" | "invest_sell";
  category: typeof TOP_UP | typeof WITHDRAW;
  /** Always positive. */
  amount: number;
};

/** What to record when a value goes from `before` to `after` and the person says it was their own money. */
export function moveFromValueChange(before: number | null, after: number): MoneyMove | null {
  const delta = Math.round((after - (before ?? 0)) * 100) / 100;
  if (delta === 0) return null;
  return delta > 0
    ? { type: "invest_buy", category: TOP_UP, amount: delta }
    : { type: "invest_sell", category: WITHDRAW, amount: -delta };
}

type Row = { type: string; category: string | null; amount: number | string; occurred_on: string };

/** Signed flows (in = positive) from stored transactions; other rows are ignored. */
export function contributionFlows(rows: Row[]): Flow[] {
  const out: Flow[] = [];
  for (const r of rows) {
    const amount = Number(r.amount);
    if (!Number.isFinite(amount)) continue;
    if (r.type === "invest_buy" && r.category === TOP_UP) {
      out.push({ date: r.occurred_on, amount });
    } else if (r.type === "invest_sell" && r.category === WITHDRAW) {
      out.push({ date: r.occurred_on, amount: -amount });
    }
  }
  return out;
}
