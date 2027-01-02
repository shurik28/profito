import { describe, expect, it } from "vitest";
import { getPracticalInsights, paybackYears } from "./practical-insights";

describe("paybackYears", () => {
  it("divides what was put in by the yearly net income", () => {
    expect(paybackYears(100000, 10000)).toBe(10);
  });
  it("is null without investment or without positive income", () => {
    expect(paybackYears(0, 5000)).toBeNull();
    expect(paybackYears(100000, 0)).toBeNull();
    expect(paybackYears(100000, -300)).toBeNull();
  });
});

describe("getPracticalInsights", () => {
  it("separates own money from earnings and shows the monthly leftover", () => {
    const r = getPracticalInsights({
      period: { contributed: 500, gain: 0 },
      month: { income: 900, expenses: 250 },
      realEstate: { invested: 0, yearlyNet: 0 },
    });
    expect(r).toEqual([
      { kind: "put_in", amount: 500 },
      { kind: "earned", amount: 0 },
      { kind: "month_left", amount: 650 },
    ]);
  });
  it("says so when real estate does not pay back yet", () => {
    const r = getPracticalInsights({
      period: { contributed: 0, gain: 0 },
      month: { income: 0, expenses: 0 },
      realEstate: { invested: 80000, yearlyNet: 0 },
    });
    expect(r).toEqual([{ kind: "payback_none" }]);
  });
  it("is empty when there is nothing to say", () => {
    expect(
      getPracticalInsights({
        period: { contributed: 0, gain: 0 },
        month: { income: 0, expenses: 0 },
        realEstate: { invested: 0, yearlyNet: 0 },
      }),
    ).toEqual([]);
  });
});
