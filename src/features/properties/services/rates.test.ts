import { describe, expect, it } from "vitest";
import { crossRate } from "./rates";

const rates = { USD: 1, EUR: 0.92, UAH: 41, ISK: 138 };

describe("crossRate", () => {
  it("converts from the base currency", () => {
    expect(crossRate(rates, "USD", "UAH")).toBe(41);
  });
  it("converts between two non-base currencies through USD", () => {
    expect(crossRate(rates, "UAH", "EUR")).toBeCloseTo(0.92 / 41, 6);
  });
  it("returns null for an unknown currency", () => {
    expect(crossRate(rates, "USD", "XXX")).toBeNull();
  });
});
