import { describe, expect, it } from "vitest";
import { estimateYearlyEarnings, suggestCryptoClass } from "./crypto";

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
