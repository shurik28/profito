// Short "worth knowing" notes for the Portfolio health banner. Pure and deterministic:
// a few calm sentences about risk, never a wall of warnings.

import type { AssetCategoryId } from "@/features/portfolio/categories";

export type PortfolioHintInput = {
  totalValue: number;
  categories: Array<{ id: AssetCategoryId; value: number; share: number }>;
};

export type PortfolioHint =
  | { kind: "idle_cash"; pct: number }
  | { kind: "concentration"; pct: number; category: AssetCategoryId }
  | { kind: "crypto_heavy"; pct: number }
  | { kind: "no_long_term_growth" };

/** Above this share, money on accounts and at home is worth a look. */
export const IDLE_CASH_SHARE = 0.15;
/** Above this share, one kind of asset carries most of the risk. */
export const CONCENTRATION_SHARE = 0.6;
/** Above this share, crypto swings move the whole portfolio. */
export const CRYPTO_SHARE = 0.1;

/** At most three hints, most important first. */
export function getPortfolioHints(input: PortfolioHintInput, max = 3): PortfolioHint[] {
  if (!(input.totalValue > 0)) return [];
  const share = (id: AssetCategoryId) => input.categories.find((c) => c.id === id)?.share ?? 0;
  const pct = (x: number) => Math.round(x * 100);
  const hints: PortfolioHint[] = [];

  const biggest = [...input.categories].sort((a, b) => b.share - a.share)[0];
  if (biggest && biggest.id !== "cash" && biggest.share >= CONCENTRATION_SHARE) {
    hints.push({ kind: "concentration", pct: pct(biggest.share), category: biggest.id });
  }
  if (share("cash") >= IDLE_CASH_SHARE) hints.push({ kind: "idle_cash", pct: pct(share("cash")) });
  if (share("crypto") >= CRYPTO_SHARE) {
    hints.push({ kind: "crypto_heavy", pct: pct(share("crypto")) });
  }
  if (share("financial") === 0) hints.push({ kind: "no_long_term_growth" });

  return hints.slice(0, max);
}
