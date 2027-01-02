import { describe, expect, it } from "vitest";
import { reminderAmount, type ReminderGoal } from "./reminders";

const base: ReminderGoal = {
  kind: "savings",
  target_amount: 1000,
  monthly_contribution: 100,
  saved: 0,
  saved_this_month: 0,
  paused_at: null,
};

describe("reminderAmount", () => {
  it("asks for the monthly plan", () => expect(reminderAmount(base)).toBe(100));
  it("asks only for what is left this month", () =>
    expect(reminderAmount({ ...base, saved_this_month: 40 })).toBe(60));
  it("is quiet once the month is covered", () =>
    expect(reminderAmount({ ...base, saved_this_month: 100 })).toBe(0));
  it("is quiet when paused", () =>
    expect(reminderAmount({ ...base, paused_at: "2027-01-01" })).toBe(0));
  it("is quiet when the goal is reached", () =>
    expect(reminderAmount({ ...base, saved: 1000 })).toBe(0));
  it("does not ask for more than is missing", () =>
    expect(reminderAmount({ ...base, saved: 950 })).toBe(50));
  it("is quiet without a monthly plan and for freedom goals", () => {
    expect(reminderAmount({ ...base, monthly_contribution: 0 })).toBe(0);
    expect(reminderAmount({ ...base, kind: "freedom" })).toBe(0);
  });
});
