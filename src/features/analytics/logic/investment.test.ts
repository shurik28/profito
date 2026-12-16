import { describe, expect, it } from "vitest";
import { investedCapital, isInvestmentExpense } from "./investment";

describe("isInvestmentExpense", () => {
  it("counts a property improvement as an investment", () => {
    expect(isInvestmentExpense({ expense_type: "capital" }, { usage_status: "rented" })).toBe(true);
  });
  it("counts any expense on a property that is not ready yet as an investment", () => {
    expect(isInvestmentExpense({ expense_type: "operating" }, { usage_status: "renovating" })).toBe(true);
    expect(isInvestmentExpense({ expense_type: "operating" }, { usage_status: "not_ready" })).toBe(true);
  });
  it("keeps running costs of a working property as operating", () => {
    expect(isInvestmentExpense({ expense_type: "operating" }, { usage_status: "rented" })).toBe(false);
    expect(isInvestmentExpense({}, { usage_status: "vacant" })).toBe(false);
  });
  it("treats an expense without a type or property as operating", () => {
    expect(isInvestmentExpense({ expense_type: null }, null)).toBe(false);
  });
});

describe("investedCapital", () => {
  const property = { purchase_price: 100000, renovation_cost: 5000, usage_status: "rented" as const };

  it("adds only improvements for a working property", () => {
    const expenses = [
      { expense_type: "capital", amount: 1000 },
      { expense_type: "operating", amount: 200 },
    ];
    expect(investedCapital(property, expenses)).toBe(106000);
  });
  it("adds every expense while the property is being renovated", () => {
    const expenses = [
      { expense_type: "capital", amount: 1000 },
      { expense_type: "operating", amount: 200 },
    ];
    expect(investedCapital({ ...property, usage_status: "renovating" }, expenses)).toBe(106200);
  });
  it("accepts string amounts from the database", () => {
    expect(investedCapital(property, [{ expense_type: "capital", amount: "250.5" }])).toBeCloseTo(105250.5);
  });
  it("handles missing prices", () => {
    expect(investedCapital({}, [])).toBe(0);
  });
});
