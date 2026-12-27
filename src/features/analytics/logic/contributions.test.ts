import { describe, expect, it } from "vitest";
import { computeGrowth } from "./growth";
import { contributionFlows, moveFromValueChange } from "./contributions";

describe("moveFromValueChange", () => {
  it("records an increase as a top-up", () => {
    expect(moveFromValueChange(1000, 1500)).toEqual({
      type: "invest_buy",
      category: "top_up",
      amount: 500,
    });
  });
  it("records a decrease as a withdrawal", () => {
    expect(moveFromValueChange(1000, 400)).toEqual({
      type: "invest_sell",
      category: "withdraw",
      amount: 600,
    });
  });
  it("records nothing when the value did not change", () => {
    expect(moveFromValueChange(1000, 1000)).toBeNull();
  });
});

describe("contributionFlows", () => {
  it("turns top-ups into positive and withdrawals into negative flows, ignores the rest", () => {
    const flows = contributionFlows([
      { type: "invest_buy", category: "top_up", amount: "500", occurred_on: "2026-12-01" },
      { type: "invest_sell", category: "withdraw", amount: 200, occurred_on: "2026-12-02" },
      { type: "invest_buy", category: "BTC", amount: 999, occurred_on: "2026-12-03" },
      { type: "expense", category: "top_up", amount: 5, occurred_on: "2026-12-03" },
    ]);
    expect(flows).toEqual([
      { date: "2026-12-01", amount: 500 },
      { date: "2026-12-02", amount: -200 },
    ]);
  });

  it("a top-up is not profit", () => {
    const flows = [
      { date: "2026-01-01", amount: 1000 },
      ...contributionFlows([
        { type: "invest_buy", category: "top_up", amount: 500, occurred_on: "2026-12-01" },
      ]),
    ];
    const g = computeGrowth({
      from: null,
      to: "2026-12-27",
      values: [
        { date: "2026-01-01", value: 1000 },
        { date: "2026-12-01", value: 1500 },
      ],
      flows,
      income: 0,
      expenses: 0,
    });
    expect(g.gain).toBe(0);
    expect(g.contributed).toBe(1500);
  });
});
