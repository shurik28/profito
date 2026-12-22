import { describe, expect, it } from "vitest";
import { getCryptoInsights } from "./crypto-insights";

describe("getCryptoInsights", () => {
  const now = new Date(2026, 11, 16); // 15 days into December
  it("splits stable and volatile coins and weights the Earn rate by value", () => {
    const r = getCryptoInsights(
      {
        coins: [
          { id: "a", value: 700, cryptoClass: "stable" },
          { id: "b", value: 200, cryptoClass: "bitcoin" },
          { id: "c", value: 100, cryptoClass: "altcoin" },
        ],
        earn: [
          { value: 500, apyPct: 4, startDate: "2026-01-01" },
          { value: 100, apyPct: 10, startDate: "2026-12-11" },
        ],
      },
      now,
    );
    expect(r.total).toBe(1000);
    expect(r.stableShare).toBeCloseTo(0.7);
    expect(r.bitcoinShare).toBeCloseTo(0.2);
    expect(r.earnShare).toBeCloseTo(0.6);
    expect(r.yearlyEarned).toBeCloseTo(30);
    expect(r.averageApy).toBeCloseTo(5);
    // 500 * 4% * 15/365 + 100 * 10% * 5/365
    expect(r.monthEarned).toBeCloseTo((500 * 0.04 * 15) / 365 + (100 * 0.1 * 5) / 365, 5);
  });
  it("is all zeros when there is no crypto", () => {
    const r = getCryptoInsights({ coins: [], earn: [] }, now);
    expect(r.total).toBe(0);
    expect(r.earnShare).toBe(0);
    expect(r.averageApy).toBe(0);
  });
});
