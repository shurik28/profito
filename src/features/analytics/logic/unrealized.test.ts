import { describe, expect, it } from "vitest";
import { marketValue, unrealizedGain } from "./unrealized";

describe("unrealized gain", () => {
  it("prefers the market price the owner entered", () => {
    expect(marketValue({ estimated_value: 150, current_value: 120, purchase_price: 100 })).toBe(
      150,
    );
    expect(marketValue({ purchase_price: 100 })).toBe(100);
  });

  it("is market price minus invested, as a separate figure", () => {
    expect(unrealizedGain(150, 100)).toEqual({ gain: 50, pct: 50 });
    expect(unrealizedGain(80, 100).gain).toBe(-20);
    expect(unrealizedGain(80, 0).pct).toBe(0);
  });
});
