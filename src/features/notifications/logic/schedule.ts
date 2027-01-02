/** Date math for reminders. Dates are local calendar days as "YYYY-MM-DD". */

export type Frequency = "once" | "weekly" | "monthly";

export const pad = (n: number) => String(n).padStart(2, "0");
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** The day of the given month (clamped to 1..28 so every month has it). */
function monthDay(year: number, month: number, day: number): Date {
  return new Date(year, month, Math.min(28, Math.max(1, day)));
}

/** First date a new reminder is due: today or later. */
export function firstDue(
  frequency: Frequency,
  dayOfMonth: number | null,
  from: Date,
  chosen?: string | null,
): string {
  if (frequency === "monthly") {
    const day = dayOfMonth ?? 1;
    const thisMonth = monthDay(from.getFullYear(), from.getMonth(), day);
    const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    return toIso(
      thisMonth >= start ? thisMonth : monthDay(from.getFullYear(), from.getMonth() + 1, day),
    );
  }
  return chosen ?? toIso(from);
}

/** Due date after a reminder was read. null = a one-time reminder is finished. */
export function nextDue(
  frequency: Frequency,
  dayOfMonth: number | null,
  dueOn: string,
  today: Date,
): string | null {
  if (frequency === "once") return null;
  let d = fromIso(dueOn);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Always land in the future, even if the reminder was ignored for a long time.
  do {
    d =
      frequency === "weekly"
        ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)
        : monthDay(d.getFullYear(), d.getMonth() + 1, dayOfMonth ?? d.getDate());
  } while (d <= start);
  return toIso(d);
}

/**
 * The date a reminder really counts from. A monthly reminder that was not read last month
 * is due on its day of the current month, not on an old date.
 */
export function effectiveDue(
  r: { frequency: Frequency; day_of_month: number | null; due_on: string },
  today: Date,
): string {
  if (r.frequency !== "monthly") return r.due_on;
  const due = fromIso(r.due_on);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  if (due >= monthStart) return r.due_on;
  return toIso(monthDay(today.getFullYear(), today.getMonth(), r.day_of_month ?? due.getDate()));
}

export function isDue(
  r: {
    frequency: Frequency;
    day_of_month: number | null;
    due_on: string;
    snoozed_until: string | null;
    done_at: string | null;
  },
  today: Date,
): boolean {
  if (r.done_at) return false;
  const t = toIso(today);
  if (r.snoozed_until && r.snoozed_until > t) return false;
  return effectiveDue(r, today) <= t;
}
