import { describe, expect, it } from "vitest";
import { effectiveDue, firstDue, isDue, nextDue } from "./schedule";

const d = (s: string) => {
  const [y, m, day] = s.split("-").map(Number);
  return new Date(y, m - 1, day);
};

describe("schedule", () => {
  it("first monthly date is this month if the day is not past", () => {
    expect(firstDue("monthly", 10, d("2027-01-02"))).toBe("2027-01-10");
    expect(firstDue("monthly", 1, d("2027-01-02"))).toBe("2027-02-01");
    expect(firstDue("monthly", 2, d("2027-01-02"))).toBe("2027-01-02");
  });
  it("moves monthly to next month and weekly by 7 days", () => {
    expect(nextDue("monthly", 5, "2027-01-05", d("2027-01-05"))).toBe("2027-02-05");
    expect(nextDue("weekly", null, "2027-01-05", d("2027-01-05"))).toBe("2027-01-12");
  });
  it("finishes one-time reminders", () => {
    expect(nextDue("once", null, "2027-01-05", d("2027-01-05"))).toBeNull();
  });
  it("skips months that were ignored", () => {
    expect(nextDue("monthly", 5, "2027-01-05", d("2027-04-20"))).toBe("2027-05-05");
  });
  it("counts an old monthly reminder from its day this month", () => {
    const r = { frequency: "monthly" as const, day_of_month: 5, due_on: "2027-01-05" };
    expect(effectiveDue(r, d("2027-02-01"))).toBe("2027-02-05");
  });
  it("is due only from its date, and not while snoozed or done", () => {
    const r = {
      frequency: "monthly" as const,
      day_of_month: 5,
      due_on: "2027-01-05",
      snoozed_until: null,
      done_at: null,
    };
    expect(isDue(r, d("2027-01-04"))).toBe(false);
    expect(isDue(r, d("2027-01-05"))).toBe(true);
    expect(isDue({ ...r, snoozed_until: "2027-01-06" }, d("2027-01-05"))).toBe(false);
    expect(isDue({ ...r, done_at: "2027-01-05T00:00:00Z" }, d("2027-01-05"))).toBe(false);
  });
});
