import { describe, expect, it } from "vitest";
import {
  carriedValue,
  computeGrowth,
  effectiveFrom,
  investmentXirr,
  periodStart,
  isSetupExpense,
  rentEarned,
  valueAt,
  xirr,
} from "./growth";

describe("valueAt", () => {
  const v = [
    { date: "2026-01-01", value: 100 },
    { date: "2026-06-01", value: 150 },
  ];
  it("takes the latest value on or before the date", () => {
    expect(valueAt(v, "2026-03-01")).toBe(100);
    expect(valueAt(v, "2026-06-01")).toBe(150);
  });
  it("returns null before the first value", () => {
    expect(valueAt(v, "2025-12-31")).toBeNull();
  });
});

describe("computeGrowth", () => {
  it("does not count a contribution as profit", () => {
    const g = computeGrowth({
      from: null,
      to: "2026-12-01",
      values: [{ date: "2026-12-01", value: 1000 }],
      flows: [{ date: "2026-01-01", amount: 1000 }],
      income: 0,
      expenses: 0,
    });
    expect(g.gain).toBe(0);
  });

  it("counts value growth and income, minus expenses", () => {
    const g = computeGrowth({
      from: null,
      to: "2026-12-01",
      values: [{ date: "2026-12-01", value: 1200 }],
      flows: [{ date: "2026-01-01", amount: 1000 }],
      income: 300,
      expenses: 100,
    });
    expect(g.valueChange).toBe(200);
    expect(g.gain).toBe(400);
    expect(g.returnPct).toBeGreaterThan(0);
  });

  it("treats reinvestment as a new contribution, not a gain", () => {
    const g = computeGrowth({
      from: null,
      to: "2026-12-01",
      values: [{ date: "2026-12-01", value: 1500 }],
      flows: [
        { date: "2026-01-01", amount: 1000 },
        { date: "2026-06-01", amount: 500 },
      ],
      income: 0,
      expenses: 0,
    });
    expect(g.contributed).toBe(1500);
    expect(g.gain).toBe(0);
  });

  it("uses the value at the start of a period", () => {
    const g = computeGrowth({
      from: "2026-06-01",
      to: "2026-12-01",
      values: [
        { date: "2026-01-01", value: 1000 },
        { date: "2026-06-01", value: 1100 },
        { date: "2026-12-01", value: 1250 },
      ],
      flows: [{ date: "2026-01-01", amount: 1000 }],
      income: 0,
      expenses: 0,
    });
    expect(g.startValue).toBe(1100);
    expect(g.contributed).toBe(0);
    expect(g.gain).toBe(150);
  });

  it("subtracts withdrawals from the value change", () => {
    const g = computeGrowth({
      from: null,
      to: "2026-12-01",
      values: [{ date: "2026-12-01", value: 600 }],
      flows: [
        { date: "2026-01-01", amount: 1000 },
        { date: "2026-08-01", amount: -500 },
      ],
      income: 0,
      expenses: 0,
    });
    expect(g.withdrawn).toBe(500);
    expect(g.gain).toBe(100);
  });

  it("has no return when nothing was invested", () => {
    const g = computeGrowth({
      from: null,
      to: "2026-12-01",
      values: [],
      flows: [],
      income: 0,
      expenses: 0,
    });
    expect(g.returnPct).toBeNull();
    expect(g.gain).toBe(0);
  });
});

describe("computeGrowth without early valuations", () => {
  it("does not show the whole value as growth when history starts late", () => {
    const g = computeGrowth({
      from: "2026-01-01",
      to: "2026-12-01",
      values: [{ date: "2026-06-01", value: 1100 }],
      flows: [{ date: "2025-01-01", amount: 1000 }],
      income: 0,
      expenses: 0,
    });
    expect(g.startValue).toBe(1000);
    expect(g.gain).toBe(100);
  });
});

describe("xirr", () => {
  it("is about 10% for 10% growth over one year", () => {
    const r = investmentXirr([{ date: "2025-12-01", amount: 1000 }], 1100, "2026-12-01");
    expect(r).not.toBeNull();
    expect(r!).toBeCloseTo(0.1, 2);
  });
  it("returns null when flows are one-sided", () => {
    expect(xirr([{ date: "2026-01-01", amount: -100 }])).toBeNull();
  });
});

describe("rentEarned", () => {
  it("counts full months of an open period", () => {
    expect(rentEarned([{ startDate: "2026-01-01", amount: 380 }], null, "2026-05-01")).toBe(
      380 * 4,
    );
  });
  it("sums several periods and respects the window", () => {
    const periods = [
      { startDate: "2026-01-01", endDate: "2026-04-30", amount: 380 },
      { startDate: "2026-05-01", amount: 420 },
    ];
    expect(rentEarned(periods, "2026-05-01", "2026-08-01")).toBe(420 * 3);
  });
  it("counts a lease that ends on the last day of a month as full months", () => {
    expect(
      rentEarned(
        [{ startDate: "2026-01-01", endDate: "2026-04-30", amount: 380 }],
        null,
        "2026-12-16",
      ),
    ).toBe(380 * 4);
  });
  it("is zero before the lease starts", () => {
    expect(rentEarned([{ startDate: "2027-01-01", amount: 100 }], null, "2026-12-01")).toBe(0);
  });
});

describe("periodStart", () => {
  it("goes back one month or one year, none for all time", () => {
    expect(periodStart("month", "2026-12-16")).toBe("2026-11-16");
    expect(periodStart("year", "2026-12-16")).toBe("2025-12-16");
    expect(periodStart("all", "2026-12-16")).toBeNull();
  });
});

describe("carriedValue", () => {
  const flows = [{ date: "2025-12-03", amount: 65000 }];
  const values = [{ date: "2026-06-02", value: 68000 }];
  it("uses the money put in until the first valuation", () => {
    expect(carriedValue(values, flows, "2025-12-16")).toBe(65000);
    expect(carriedValue(values, flows, "2025-12-01")).toBe(0);
  });
  it("uses the valuation once there is one", () => {
    expect(carriedValue(values, flows, "2026-07-01")).toBe(68000);
  });
});

describe("isSetupExpense", () => {
  it("counts furniture and anything before the first rent as setup", () => {
    expect(isSetupExpense({ spent_on: "2026-03-01", category: "furniture" }, "2026-01-01")).toBe(
      true,
    );
    expect(isSetupExpense({ spent_on: "2025-12-05", category: "other" }, "2026-01-01")).toBe(true);
    expect(isSetupExpense({ spent_on: "2026-03-01", category: "utilities" }, "2026-01-01")).toBe(
      false,
    );
    expect(isSetupExpense({ spent_on: "2026-03-01", category: "utilities" }, null)).toBe(false);
  });
});

describe("effectiveFrom", () => {
  it("cuts a period that is longer than the history", () => {
    expect(effectiveFrom("2025-12-20", "2026-07-20")).toBeNull();
  });
  it("keeps the period when there is older history", () => {
    expect(effectiveFrom("2025-12-20", "2024-01-01")).toBe("2025-12-20");
  });
  it("keeps all-time and unknown history as they are", () => {
    expect(effectiveFrom(null, "2026-01-01")).toBeNull();
    expect(effectiveFrom("2025-12-20", null)).toBe("2025-12-20");
  });
  it("makes year equal to all for a young holding", () => {
    const base = {
      to: "2026-12-20",
      values: [{ date: "2026-12-20", value: 100_000 }],
      flows: [{ date: "2026-07-20", amount: 100_000 }],
      income: 3000,
      expenses: 0,
    };
    const all = computeGrowth({ ...base, from: null });
    const year = computeGrowth({ ...base, from: effectiveFrom("2025-12-20", "2026-07-20") });
    expect(year.returnPct).toBeCloseTo(all.returnPct!, 6);
    // Without the cut the year figure is inflated by the shorter holding time.
    const raw = computeGrowth({ ...base, from: "2025-12-20" });
    expect(raw.returnPct!).toBeGreaterThan(all.returnPct! * 1.5);
  });
});
