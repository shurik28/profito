export type DepositCapitalization = "none" | "monthly" | "quarterly" | "yearly" | "at_maturity";

/**
 * Pure deposit maths. No dates are read from the clock here: callers pass `asOf`.
 * Interest uses a simple 365-day year.
 */

export type DepositTerms = {
  principal: number;
  ratePct: number;
  startDate: string; // ISO date
  endDate: string | null; // ISO date, null when open-ended
  capitalization: DepositCapitalization;
};

const DAY_MS = 86_400_000;

const PERIODS_PER_YEAR: Partial<Record<DepositCapitalization, number>> = {
  monthly: 12,
  quarterly: 4,
  yearly: 1,
};

function toUtc(date: string): number {
  return new Date(`${date.slice(0, 10)}T00:00:00Z`).getTime();
}

/** Years that have passed since the start, never past the end date and never negative. */
function elapsedYears(terms: DepositTerms, asOf: Date): number {
  const start = toUtc(terms.startDate);
  const asOfMs = Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate());
  const end = terms.endDate ? toUtc(terms.endDate) : Number.POSITIVE_INFINITY;
  const to = Math.min(asOfMs, end);
  return Math.max(0, to - start) / DAY_MS / 365;
}

/** Principal plus interest earned from the start up to `asOf` (capped at the end date). */
export function valueAt(terms: DepositTerms, asOf: Date): number {
  const years = elapsedYears(terms, asOf);
  const rate = terms.ratePct / 100;
  const periods = PERIODS_PER_YEAR[terms.capitalization];

  if (!periods) {
    // No capitalization: simple interest.
    return terms.principal * (1 + rate * years);
  }

  const exact = years * periods;
  const full = Math.floor(exact);
  const partial = exact - full;
  const afterFull = terms.principal * Math.pow(1 + rate / periods, full);
  // The unfinished period earns simple interest until it is capitalized.
  return afterFull * (1 + (rate / periods) * partial);
}

/** Interest earned so far. */
export function accruedInterest(terms: DepositTerms, asOf: Date): number {
  return valueAt(terms, asOf) - terms.principal;
}

/** Interest for the whole term, or null when the deposit has no end date. */
export function totalInterest(terms: DepositTerms): number | null {
  if (!terms.endDate) return null;
  return accruedInterest(terms, new Date(`${terms.endDate.slice(0, 10)}T00:00:00Z`));
}

/** Rough yearly income used on the overview: principal times the yearly rate. */
export function yearlyInterest(terms: DepositTerms): number {
  return terms.principal * (terms.ratePct / 100);
}

/** Whole days until the end date. Negative once the term is over, null when open-ended. */
export function daysToMaturity(endDate: string | null, asOf: Date): number | null {
  if (!endDate) return null;
  const asOfMs = Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate());
  return Math.round((toUtc(endDate) - asOfMs) / DAY_MS);
}

export type DepositStatus = "open_ended" | "active" | "ending_soon" | "matured";

/** `ending_soon` starts 30 days before the end date. */
export function depositStatus(endDate: string | null, asOf: Date): DepositStatus {
  const days = daysToMaturity(endDate, asOf);
  if (days === null) return "open_ended";
  if (days < 0) return "matured";
  if (days <= 30) return "ending_soon";
  return "active";
}

export type DepositSummaryInput = DepositTerms & { currency: string; id: string };

export type DepositSummary = {
  /** Totals are kept per currency until FX rates are available. */
  byCurrency: { currency: string; principal: number; yearlyInterest: number; earned: number }[];
  /** Closest end date that is still in the future. */
  nextMaturity: { id: string; endDate: string; days: number } | null;
};

export function summarizeDeposits(items: DepositSummaryInput[], asOf: Date): DepositSummary {
  const map = new Map<string, DepositSummary["byCurrency"][number]>();
  let next: DepositSummary["nextMaturity"] = null;

  for (const item of items) {
    const row = map.get(item.currency) ?? {
      currency: item.currency,
      principal: 0,
      yearlyInterest: 0,
      earned: 0,
    };
    row.principal += item.principal;
    row.earned += accruedInterest(item, asOf);
    if (depositStatus(item.endDate, asOf) !== "matured") {
      row.yearlyInterest += yearlyInterest(item);
    }
    map.set(item.currency, row);

    const days = daysToMaturity(item.endDate, asOf);
    if (item.endDate && days !== null && days >= 0 && (!next || days < next.days)) {
      next = { id: item.id, endDate: item.endDate, days };
    }
  }

  return {
    byCurrency: [...map.values()].sort((a, b) => b.principal - a.principal),
    nextMaturity: next,
  };
}
