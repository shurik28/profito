// What an owner actually wants to know, in a few plain lines. Pure: figures in, facts out.

export type PracticalInput = {
  /** Selected period: money put in by the owner, and what the assets earned on their own. */
  period: { contributed: number; gain: number };
  /** Last month: income minus running costs, all sections together. */
  month: { income: number; expenses: number };
  /** Real estate: all money put in, and rent minus costs over the last year. */
  realEstate: { invested: number; yearlyNet: number };
};

export type PracticalInsight =
  | { kind: "put_in"; amount: number }
  | { kind: "earned"; amount: number }
  | { kind: "month_left"; amount: number }
  | { kind: "payback"; years: number }
  | { kind: "payback_none" };

/** Years to earn back the money put into real estate at the current pace; null when not applicable. */
export function paybackYears(invested: number, yearlyNet: number): number | null {
  if (!(invested > 0) || !(yearlyNet > 0)) return null;
  return invested / yearlyNet;
}

export function getPracticalInsights(input: PracticalInput): PracticalInsight[] {
  const out: PracticalInsight[] = [];
  if (input.period.contributed > 0) out.push({ kind: "put_in", amount: input.period.contributed });
  if (input.period.contributed > 0 || input.period.gain !== 0) {
    out.push({ kind: "earned", amount: input.period.gain });
  }
  if (input.month.income > 0 || input.month.expenses > 0) {
    out.push({ kind: "month_left", amount: input.month.income - input.month.expenses });
  }
  if (input.realEstate.invested > 0) {
    const years = paybackYears(input.realEstate.invested, input.realEstate.yearlyNet);
    out.push(years == null ? { kind: "payback_none" } : { kind: "payback", years });
  }
  return out;
}
