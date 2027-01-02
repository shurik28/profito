/**
 * Capital forecast for financial goals. Plain compound growth with a fixed monthly top-up.
 * Nominal values only (inflation comes in a later stage).
 */

export type ForecastInput = {
  /** Capital today. */
  current: number;
  /** Money added every month. */
  monthly: number;
  /** Expected yearly growth, in percent. */
  annualReturnPct: number;
};

export const MAX_FORECAST_MONTHS = 1200; // 100 years

/** Growth rate per month equal to the yearly rate when compounded. */
export function monthlyRate(annualReturnPct: number): number {
  return Math.pow(1 + annualReturnPct / 100, 1 / 12) - 1;
}

/** Capital after `months` months (top-up is added at the end of each month). */
export function projectValue(input: ForecastInput, months: number): number {
  const r = monthlyRate(input.annualReturnPct);
  let value = input.current;
  for (let i = 0; i < months; i++) value = value * (1 + r) + input.monthly;
  return value;
}

/** Months until capital reaches `target`; 0 if already there; null if it never will (within 100 years). */
export function monthsToTarget(input: ForecastInput, target: number): number | null {
  if (input.current >= target) return 0;
  const r = monthlyRate(input.annualReturnPct);
  let value = input.current;
  for (let i = 1; i <= MAX_FORECAST_MONTHS; i++) {
    value = value * (1 + r) + input.monthly;
    if (value >= target) return i;
  }
  return null;
}

/** Whole months from `from` to `to` (never negative). */
export function monthsBetween(from: Date, to: Date): number {
  const m = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  return Math.max(0, m);
}

/** Monthly top-up needed to reach `target` in `months` months. 0 if already on track. */
export function requiredMonthly(
  current: number,
  target: number,
  months: number,
  annualReturnPct: number,
): number {
  if (current >= target || months <= 0) return 0;
  const r = monthlyRate(annualReturnPct);
  const grown = current * Math.pow(1 + r, months);
  const factor = r === 0 ? months : (Math.pow(1 + r, months) - 1) / r;
  return Math.max(0, (target - grown) / factor);
}

export type GoalStatus = "reached" | "on_track" | "behind" | "no_date" | "unreachable";

export type GoalProgress = {
  /** 0..1 */
  progress: number;
  status: GoalStatus;
  /** Months until the target at the current pace (null = never). */
  monthsLeft: number | null;
  /** Projected date of reaching the target. */
  reachedOn: Date | null;
  /** Extra monthly amount needed to hit the chosen date (0 when on track or no date). */
  extraMonthlyNeeded: number;
};

export function evaluateGoal(
  goal: { target: number; targetDate: string | null; monthly: number; annualReturnPct: number },
  current: number,
  now: Date = new Date(),
): GoalProgress {
  const progress = goal.target > 0 ? Math.min(1, Math.max(0, current / goal.target)) : 0;
  const input = { current, monthly: goal.monthly, annualReturnPct: goal.annualReturnPct };
  const monthsLeft = monthsToTarget(input, goal.target);
  const reachedOn =
    monthsLeft === null
      ? null
      : new Date(now.getFullYear(), now.getMonth() + monthsLeft, now.getDate());

  if (current >= goal.target) {
    return { progress: 1, status: "reached", monthsLeft: 0, reachedOn: now, extraMonthlyNeeded: 0 };
  }
  if (monthsLeft === null) {
    return { progress, status: "unreachable", monthsLeft, reachedOn, extraMonthlyNeeded: 0 };
  }
  if (!goal.targetDate) {
    return { progress, status: "no_date", monthsLeft, reachedOn, extraMonthlyNeeded: 0 };
  }
  const monthsToDate = monthsBetween(now, new Date(goal.targetDate));
  const onTrack = monthsLeft <= monthsToDate;
  const needed = requiredMonthly(current, goal.target, monthsToDate, goal.annualReturnPct);
  return {
    progress,
    status: onTrack ? "on_track" : "behind",
    monthsLeft,
    reachedOn,
    extraMonthlyNeeded: onTrack ? 0 : Math.max(0, needed - goal.monthly),
  };
}
