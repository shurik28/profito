import { describe, expect, it } from "vitest";
import { getPortfolioHints } from "./portfolio-hints";

const cats = (shares: Partial<Record<string, number>>) =>
  (["real_estate", "crypto", "deposits", "financial", "cash", "other"] as const).map((id) => ({
    id,
    share: shares[id] ?? 0,
    value: (shares[id] ?? 0) * 1000,
  }));

describe("getPortfolioHints", () => {
  it("says nothing for an empty portfolio", () => {
    expect(getPortfolioHints({ totalValue: 0, categories: cats({}) })).toEqual([]);
  });
  it("puts concentration first, then idle cash, and keeps it to three", () => {
    const hints = getPortfolioHints({
      totalValue: 1000,
      categories: cats({ real_estate: 0.62, cash: 0.2, crypto: 0.12, deposits: 0.06 }),
    });
    expect(hints).toEqual([
      { kind: "concentration", pct: 62, category: "real_estate" },
      { kind: "idle_cash", pct: 20 },
      { kind: "crypto_heavy", pct: 12 },
    ]);
  });
  it("suggests long-term growth only when there are no stocks or funds", () => {
    const none = getPortfolioHints({
      totalValue: 1000,
      categories: cats({ deposits: 0.5, other: 0.5 }),
    });
    expect(none).toEqual([{ kind: "no_long_term_growth" }]);
    const some = getPortfolioHints({
      totalValue: 1000,
      categories: cats({ deposits: 0.5, financial: 0.5 }),
    });
    expect(some).toEqual([]);
  });
});
