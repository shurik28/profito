import { describe, expect, it } from "vitest";
import {
  evaluateGoal,
  monthsToTarget,
  projectValue,
  requiredMonthly,
} from "./forecast";

describe("forecast", () => {
  it("adds top-ups without growth at 0%", () => {
    expect(projectValue({ current: 1000, monthly: 100, annualReturnPct: 0 }, 12)).toBeCloseTo(2200);
  });
  it("compounds to the yearly rate after 12 months", () => {
    expect(projectValue({ current: 1000, monthly: 0, annualReturnPct: 10 }, 12)).toBeCloseTo(1100, 4);
  });
  it("finds months to target", () => {
    expect(monthsToTarget({ current: 0, monthly: 100, annualReturnPct: 0 }, 1000)).toBe(10);
    expect(monthsToTarget({ current: 2000, monthly: 0, annualReturnPct: 0 }, 1000)).toBe(0);
    expect(monthsToTarget({ current: 0, monthly: 0, annualReturnPct: 0 }, 1000)).toBeNull();
  });
  it("required monthly matches the projection", () => {
    const need = requiredMonthly(1000, 10000, 60, 5);
    expect(projectValue({ current: 1000, monthly: need, annualReturnPct: 5 }, 60)).toBeCloseTo(10000, 2);
  });
  it("flags a goal as behind with the missing amount", () => {
    const now = new Date(2027, 0, 1);
    const g = evaluateGoal(
      { target: 12000, targetDate: "2028-01-01", monthly: 100, annualReturnPct: 0 },
      0,
      now,
    );
    expect(g.status).toBe("behind");
    expect(g.extraMonthlyNeeded).toBeCloseTo(900);
  });
  it("marks reached and on track", () => {
    const now = new Date(2027, 0, 1);
    expect(evaluateGoal({ target: 100, targetDate: null, monthly: 0, annualReturnPct: 0 }, 150, now).status).toBe("reached");
    expect(evaluateGoal({ target: 1200, targetDate: "2028-01-01", monthly: 100, annualReturnPct: 0 }, 0, now).status).toBe("on_track");
  });
});
