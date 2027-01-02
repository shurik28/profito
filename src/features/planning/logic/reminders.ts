/**
 * Monthly reminders for financial goals. A goal asks for a reminder while it is active:
 * not paused, not archived, not yet fully saved, has a monthly plan, and this month's plan
 * is not covered yet.
 */
export type ReminderGoal = {
  kind: string;
  target_amount: number;
  monthly_contribution: number;
  saved: number;
  saved_this_month: number;
  paused_at: string | null;
};

/** Money still to set aside this month (USD), or 0 when no reminder is due. */
export function reminderAmount(goal: ReminderGoal): number {
  if (goal.kind === "freedom") return 0; // measured by total capital, nothing to set aside
  if (goal.paused_at) return 0;
  if (goal.saved >= goal.target_amount) return 0;
  if (goal.monthly_contribution <= 0) return 0;
  const left = goal.monthly_contribution - goal.saved_this_month;
  if (left <= 0) return 0;
  // Never ask for more than is missing to reach the goal.
  return Math.min(left, goal.target_amount - goal.saved);
}
