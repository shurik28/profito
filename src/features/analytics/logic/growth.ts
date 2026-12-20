/**
 * Portfolio growth: how much was really earned, without counting money the owner put in
 * (purchases, top-ups, reinvestment) as profit.
 *
 *   gain = (value now - value at start) - contributed + withdrawn + income - expenses
 */

export type Flow = {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  /** Positive = money the owner put in, negative = money taken out. */
  amount: number;
};

export type ValuePoint = { date: string; value: number };

export type GrowthInput = {
  /** Period start (ISO date) or null for "since the first investment". */
  from: string | null;
  /** Period end (ISO date). */
  to: string;
  /** Value history, any order. */
  values: ValuePoint[];
  /** Owner money in/out over the whole life of the asset (filtered to the period inside). */
  flows: Flow[];
  /** Earned income inside the period (rent, interest, dividends). */
  income: number;
  /** Running costs inside the period (not investments). */
  expenses: number;
};

export type GrowthResult = {
  startValue: number;
  endValue: number;
  contributed: number;
  withdrawn: number;
  valueChange: number;
  income: number;
  expenses: number;
  /** Money earned over the period. */
  gain: number;
  /** Modified Dietz return for the period, in percent. null when there is no capital base. */
  returnPct: number | null;
  /** Capital the return is measured against (start value + time-weighted contributions). */
  base: number;
};

const DAY = 86_400_000;

function ts(date: string): number {
  return Date.parse(date.slice(0, 10) + "T00:00:00Z");
}

/** Latest known value on or before `date`; null when nothing is known yet. */
export function valueAt(values: ValuePoint[], date: string): number | null {
  const t = ts(date);
  let best: ValuePoint | null = null;
  for (const v of values) {
    if (ts(v.date) <= t && (!best || ts(v.date) >= ts(best.date))) best = v;
  }
  return best ? best.value : null;
}

/**
 * What one asset was worth on `date`: its latest valuation, or, when it had not been valued yet,
 * the money put into it by then. Applied per asset before summing, so a period that starts between
 * a purchase and its first valuation does not count the whole asset as growth.
 */
export function carriedValue(values: ValuePoint[], flows: Flow[], date: string): number {
  const known = valueAt(values, date);
  if (known != null) return known;
  const t = ts(date);
  return Math.max(
    0,
    flows.filter((f) => ts(f.date) <= t).reduce((s, f) => s + f.amount, 0),
  );
}

export function computeGrowth(input: GrowthInput): GrowthResult {
  const { from, to, values, flows, income, expenses } = input;
  const firstFlow = flows.length ? Math.min(...flows.map((f) => ts(f.date))) : null;
  const firstValue = values.length ? Math.min(...values.map((v) => ts(v.date))) : null;
  const begin = [firstFlow, firstValue].filter((x): x is number => x != null);
  const startT = from ? ts(from) : begin.length ? Math.min(...begin) : ts(to);
  const endT = ts(to);

  // Flows on the start day belong to the period (the value at start excludes them).
  const inPeriod = flows.filter((f) => {
    const t = ts(f.date);
    return t <= endT && (from ? t > startT : true);
  });
  const contributed = inPeriod.filter((f) => f.amount > 0).reduce((s, f) => s + f.amount, 0);
  const withdrawn = -inPeriod.filter((f) => f.amount < 0).reduce((s, f) => s + f.amount, 0);

  // No valuation before the start (it was added later): the money put in until then is the
  // best guess, so the whole value is not mistaken for growth.
  const startValue = from
    ? (valueAt(values, from) ??
      flows.filter((f) => ts(f.date) <= startT).reduce((s, f) => s + f.amount, 0))
    : 0;
  const endValue = valueAt(values, to) ?? 0;

  // An open period with no start: the first contribution is the starting capital.
  const valueChange = endValue - startValue - contributed + withdrawn;
  const gain = valueChange + income - expenses;

  // Modified Dietz: capital base = start value + time-weighted contributions.
  const span = Math.max(DAY, endT - startT);
  const weighted = inPeriod.reduce((s, f) => {
    const w = Math.min(1, Math.max(0, (endT - ts(f.date)) / span));
    return s + f.amount * w;
  }, 0);
  const base = startValue + weighted;
  const returnPct = base > 0 ? (gain / base) * 100 : null;

  return {
    startValue,
    endValue,
    contributed,
    withdrawn,
    valueChange,
    income,
    expenses,
    gain,
    returnPct,
    base,
  };
}

/**
 * Annualised return (XIRR) for dated cash flows from the owner's point of view:
 * contributions negative, withdrawals and the final value positive.
 * Returns a fraction (0.12 = 12% a year) or null when it cannot be solved.
 */
export function xirr(cashflows: Flow[]): number | null {
  if (cashflows.length < 2) return null;
  const hasNeg = cashflows.some((c) => c.amount < 0);
  const hasPos = cashflows.some((c) => c.amount > 0);
  if (!hasNeg || !hasPos) return null;
  const t0 = Math.min(...cashflows.map((c) => ts(c.date)));
  const npv = (r: number) =>
    cashflows.reduce((s, c) => s + c.amount / Math.pow(1 + r, (ts(c.date) - t0) / (365 * DAY)), 0);
  let lo = -0.99;
  let hi = 10;
  let fLo = npv(lo);
  const fHi = npv(hi);
  if (!Number.isFinite(fLo) || !Number.isFinite(fHi) || fLo * fHi > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-7) return mid;
    if (fLo * fMid < 0) hi = mid;
    else {
      lo = mid;
      fLo = fMid;
    }
  }
  return (lo + hi) / 2;
}

/** XIRR for an investment: contributions out, withdrawals and today's value in. */
export function investmentXirr(
  flows: Flow[],
  endValue: number,
  to: string,
  income: Flow[] = [],
): number | null {
  const cf: Flow[] = [
    ...flows.map((f) => ({ date: f.date, amount: -f.amount })),
    ...income,
    { date: to, amount: endValue },
  ];
  return xirr(cf);
}

export type RentPeriodLike = { startDate: string; endDate?: string | null; amount: number };

/** Rent earned from lease periods: monthly amount for every full month inside [from, to]. */
export function rentEarned(periods: RentPeriodLike[], from: string | null, to: string): number {
  const toT = ts(to);
  const fromT = from ? ts(from) : -Infinity;
  let total = 0;
  for (const p of periods) {
    const s = Math.max(ts(p.startDate), fromT);
    // The end date is the last day of the lease, so the lease runs through it.
    const e = Math.min(p.endDate ? ts(p.endDate) + DAY : toT, toT);
    if (e <= s) continue;
    const sd = new Date(s);
    const ed = new Date(e);
    let months =
      (ed.getUTCFullYear() - sd.getUTCFullYear()) * 12 + (ed.getUTCMonth() - sd.getUTCMonth());
    if (ed.getUTCDate() < sd.getUTCDate()) months -= 1;
    total += Math.max(0, months) * p.amount;
  }
  return total;
}

export type GrowthPeriod = "month" | "year" | "all";

/** Start date of a period ending on `to` (ISO), or null for all time. */
export function periodStart(period: GrowthPeriod, to: string): string | null {
  if (period === "all") return null;
  const d = new Date(ts(to));
  if (period === "month") d.setUTCMonth(d.getUTCMonth() - 1);
  else d.setUTCFullYear(d.getUTCFullYear() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * A period longer than the history is cut to the history. Otherwise a holding bought 5 months ago
 * would be measured over a full year, and its "year" return (earnings spread over capital that was
 * only there for part of the year) would read as an annual rate, several times larger than the
 * "all time" figure for the very same money.
 */
export function effectiveFrom(from: string | null, firstDate: string | null): string | null {
  if (!from || !firstDate) return from;
  return ts(firstDate) >= ts(from) ? null : from;
}

/**
 * Money spent before a property is first rented out (furniture, setup) or on furniture and
 * renovation at any time is part of getting it ready, so it counts as money put in.
 */
export function isSetupExpense(
  expense: { spent_on: string; category?: string | null },
  firstRentStart: string | null,
): boolean {
  if (expense.category === "furniture" || expense.category === "renovation") return true;
  return firstRentStart != null && ts(expense.spent_on) < ts(firstRentStart);
}
