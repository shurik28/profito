import { describe, expect, it } from "vitest";
import { earnedThisMonth, estimateYearlyEarnings, groupCoins, suggestCryptoClass } from "./crypto";

describe("suggestCryptoClass", () => {
  it("puts Bitcoin in its own class, case-insensitively", () => {
    expect(suggestCryptoClass("btc")).toBe("bitcoin");
    expect(suggestCryptoClass(" BTC ")).toBe("bitcoin");
  });
  it("recognises stablecoins", () => {
    for (const s of ["USDT", "usdc", "DAI"]) expect(suggestCryptoClass(s)).toBe("stable");
  });
  it("treats everything else, including Ethereum, as an altcoin", () => {
    expect(suggestCryptoClass("ETH")).toBe("altcoin");
    expect(suggestCryptoClass("")).toBe("altcoin");
    expect(suggestCryptoClass(null)).toBe("altcoin");
  });
});

describe("estimateYearlyEarnings", () => {
  it("is value times yield", () => {
    expect(estimateYearlyEarnings(1000, 5)).toBe(50);
  });
  it("is 0 without a value", () => {
    expect(estimateYearlyEarnings(null, 5)).toBe(0);
  });
});

describe("groupCoins", () => {
  const coin = (id: string, symbol: string | null, quantity: number, source: string) => ({
    id,
    name: symbol ?? "Thing",
    symbol,
    quantity,
    cryptoClass: null,
    source,
  });
  const values: Record<string, number> = { a: 100, b: 1000, c: 50, d: 10 };
  it("puts the same coin from several exchanges in one row, largest first", () => {
    const groups = groupCoins(
      [
        coin("a", "usdt", 100, "Bybit"),
        coin("b", "USDT", 1000, "WhiteBIT"),
        coin("c", "BTC", 0.001, "Bybit"),
      ],
      (x) => values[x.id] ?? 0,
    );
    expect(groups.map((g) => g.key)).toEqual(["USDT", "BTC"]);
    expect(groups[0]?.quantity).toBe(1100);
    expect(groups[0]?.entries.map((e) => e.source)).toEqual(["WhiteBIT", "Bybit"]);
    expect(groups[0]?.cryptoClass).toBe("stable");
  });
});

describe("earnedThisMonth", () => {
  it("counts from the start of the month, or from the start of the plan if later", () => {
    const now = new Date(2026, 11, 11);
    expect(earnedThisMonth(365, 10, "2026-01-01", now)).toBeCloseTo(1);
    expect(earnedThisMonth(365, 10, "2026-12-06", now)).toBeCloseTo(0.5);
    expect(earnedThisMonth(365, 0, "2026-01-01", now)).toBe(0);
  });
});
