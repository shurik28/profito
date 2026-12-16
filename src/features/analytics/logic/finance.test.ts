import { describe, expect, it } from "vitest";
import {
  capRate,
  cashFlow,
  irr,
  monthlyMortgagePayment,
  paybackPeriod,
  roi,
} from "./finance";

describe("roi", () => {
  it("is annual net cash flow over total invested, in percent", () => {
    expect(roi({ annualNetCashFlow: 6000, totalInvested: 100000 })).toBeCloseTo(6);
  });
  it("is 0 when nothing is invested", () => {
    expect(roi({ annualNetCashFlow: 6000, totalInvested: 0 })).toBe(0);
  });
  it("can be negative", () => {
    expect(roi({ annualNetCashFlow: -1000, totalInvested: 50000 })).toBeCloseTo(-2);
  });
});

describe("paybackPeriod", () => {
  it("is invested over yearly cash flow", () => {
    expect(paybackPeriod({ totalInvested: 100000, annualNetCashFlow: 5000 })).toBe(20);
  });
  it("is null when the property does not earn", () => {
    expect(paybackPeriod({ totalInvested: 100000, annualNetCashFlow: 0 })).toBeNull();
    expect(paybackPeriod({ totalInvested: 100000, annualNetCashFlow: -100 })).toBeNull();
  });
});

describe("capRate", () => {
  it("is net operating income over current value", () => {
    expect(capRate({ annualNetOperatingIncome: 8000, currentValue: 200000 })).toBeCloseTo(4);
  });
  it("is 0 without a value", () => {
    expect(capRate({ annualNetOperatingIncome: 8000, currentValue: 0 })).toBe(0);
  });
});

describe("cashFlow", () => {
  it("subtracts expenses and mortgage", () => {
    expect(cashFlow({ monthlyIncome: 1000, monthlyExpenses: 300, monthlyMortgage: 200 })).toBe(500);
  });
  it("treats the mortgage as optional", () => {
    expect(cashFlow({ monthlyIncome: 1000, monthlyExpenses: 300 })).toBe(700);
  });
});

describe("monthlyMortgagePayment", () => {
  it("matches the standard annuity formula", () => {
    // 200k, 6% a year, 30 years -> about 1199.10
    expect(monthlyMortgagePayment(200000, 6, 360)).toBeCloseTo(1199.1, 1);
  });
  it("splits evenly with a zero rate", () => {
    expect(monthlyMortgagePayment(12000, 0, 12)).toBe(1000);
  });
  it("is 0 for no loan or no term", () => {
    expect(monthlyMortgagePayment(0, 5, 360)).toBe(0);
    expect(monthlyMortgagePayment(1000, 5, 0)).toBe(0);
  });
});

describe("irr", () => {
  it("finds the rate that makes NPV zero", () => {
    // -100 now, +110 in a year -> 10%
    expect(irr({ cashFlows: [-100, 110] })).toBeCloseTo(10, 3);
  });
  it("is null with fewer than two cash flows", () => {
    expect(irr({ cashFlows: [-100] })).toBeNull();
  });
  it("is null when there is no sign change", () => {
    expect(irr({ cashFlows: [100, 100] })).toBeNull();
  });
});
