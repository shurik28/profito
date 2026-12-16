import { describe, expect, it } from "vitest";
import {
  accruedInterest,
  daysToMaturity,
  depositStatus,
  totalInterest,
  valueAt,
  yearlyInterest,
  type DepositTerms,
} from "./deposit";

const base: DepositTerms = {
  principal: 10000,
  ratePct: 5,
  startDate: "2026-01-01",
  endDate: "2027-01-01",
  capitalization: "none",
};
const day = (s: string) => new Date(`${s}T00:00:00Z`);

describe("deposit maths", () => {
  it("earns simple interest without capitalization", () => {
    expect(totalInterest(base)).toBeCloseTo(500, 0);
  });
  it("earns nothing before the start date", () => {
    expect(accruedInterest(base, day("2025-12-01"))).toBe(0);
  });
  it("stops earning after the end date", () => {
    expect(accruedInterest(base, day("2030-01-01"))).toBeCloseTo(accruedInterest(base, day("2027-01-01")), 6);
  });
  it("capitalizing monthly earns more than simple interest", () => {
    const monthly = { ...base, capitalization: "monthly" as const };
    expect(valueAt(monthly, day("2027-01-01"))).toBeGreaterThan(valueAt(base, day("2027-01-01")));
  });
  it("has no total for an open-ended deposit", () => {
    expect(totalInterest({ ...base, endDate: null })).toBeNull();
  });
  it("yearly interest is principal times rate", () => {
    expect(yearlyInterest(base)).toBe(500);
  });
});

describe("daysToMaturity and status", () => {
  it("counts whole days", () => {
    expect(daysToMaturity("2026-01-31", day("2026-01-01"))).toBe(30);
  });
  it("is negative after the term and null when open-ended", () => {
    expect(daysToMaturity("2026-01-01", day("2026-01-11"))).toBe(-10);
    expect(daysToMaturity(null, day("2026-01-11"))).toBeNull();
  });
  it("flags a deposit that ends within 30 days", () => {
    expect(depositStatus("2026-02-01", day("2026-01-10"))).toBe("ending_soon");
    expect(depositStatus("2026-12-01", day("2026-01-10"))).toBe("active");
    expect(depositStatus("2026-01-01", day("2026-01-10"))).toBe("matured");
    expect(depositStatus(null, day("2026-01-10"))).toBe("open_ended");
  });
});
