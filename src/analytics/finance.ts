// Pure financial calculation engine — UI-free, testable, reusable.

export type CashFlowInputs = {
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyMortgage?: number;
};

export type RoiInputs = {
  annualNetCashFlow: number;
  totalInvested: number; // purchase price + renovation + closing
};

export type CapRateInputs = {
  annualNetOperatingIncome: number; // income - operating expenses (excl mortgage)
  currentValue: number;
};

export type PaybackInputs = {
  totalInvested: number;
  annualNetCashFlow: number;
};

export type IrrInputs = {
  /** First entry is the initial outflow (negative), then yearly net cash flows, optionally a terminal sale */
  cashFlows: number[];
};

export type CalculatorInputs = {
  purchasePrice: number;
  renovationCost: number;
  downPaymentPct: number; // 0..100
  interestRate: number; // annual % e.g. 6.5
  termYears: number;
  monthlyRent: number;
  monthlyExpenses: number; // excluding mortgage
  appreciationPct: number; // annual %
  inflationPct: number; // annual %
  rentGrowthPct: number; // annual %
  holdingYears: number;
};

export type CalculatorResult = {
  totalInvested: number;
  loanAmount: number;
  monthlyMortgage: number;
  monthlyCashFlow: number;
  annualCashFlow: number;
  roi: number; // %
  capRate: number; // %
  paybackYears: number | null;
  irr: number | null; // %
  yearly: Array<{
    year: number;
    income: number;
    expenses: number;
    mortgage: number;
    cashFlow: number;
    cumulativeCashFlow: number;
    propertyValue: number;
    realCashFlow: number; // inflation-adjusted
  }>;
  verdict: "excellent" | "good" | "fair" | "poor";
};

export function monthlyMortgagePayment(
  principal: number,
  annualRatePct: number,
  termMonths: number,
): number {
  if (principal <= 0 || termMonths <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / termMonths;
  return (principal * r) / (1 - Math.pow(1 + r, -termMonths));
}

export function cashFlow({ monthlyIncome, monthlyExpenses, monthlyMortgage = 0 }: CashFlowInputs) {
  return monthlyIncome - monthlyExpenses - monthlyMortgage;
}

export function roi({ annualNetCashFlow, totalInvested }: RoiInputs): number {
  if (totalInvested <= 0) return 0;
  return (annualNetCashFlow / totalInvested) * 100;
}

export function capRate({ annualNetOperatingIncome, currentValue }: CapRateInputs): number {
  if (currentValue <= 0) return 0;
  return (annualNetOperatingIncome / currentValue) * 100;
}

export function paybackPeriod({ totalInvested, annualNetCashFlow }: PaybackInputs): number | null {
  if (annualNetCashFlow <= 0) return null;
  return totalInvested / annualNetCashFlow;
}

/** Internal Rate of Return via bisection — robust enough for our use case. */
export function irr({ cashFlows }: IrrInputs): number | null {
  if (cashFlows.length < 2) return null;
  const npv = (rate: number) =>
    cashFlows.reduce((acc, cf, i) => acc + cf / Math.pow(1 + rate, i), 0);

  let lo = -0.99;
  let hi = 10;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    const v = npv(mid);
    if (Math.abs(v) < 1e-6) return mid * 100;
    if (npv(lo) * v < 0) hi = mid;
    else lo = mid;
  }
  return ((lo + hi) / 2) * 100;
}

export function inflationAdjusted(nominal: number, inflationPct: number, years: number) {
  return nominal / Math.pow(1 + inflationPct / 100, years);
}

// ──────────────────────────────────────────────────────────────
// Real Return Analytics
//
// IMPORTANT: These functions compute analytical CONTEXT only.
// They do NOT modify property values, estimated values, portfolio
// values, or capital growth figures.
//
// Nominal values (Capital Growth, Total Return) are always computed
// from actual property data and remain completely unchanged.
// Inflation provides a lens to understand purchasing-power performance.
// ──────────────────────────────────────────────────────────────

/**
 * Real Capital Growth — nominal growth adjusted for inflation context.
 * Uses Fisher equation approximation (nominal − inflation).
 *
 * Example:
 *   Capital Growth: +20%
 *   Inflation:       12%
 *   Real Capital Growth: +8%
 *
 * The original Capital Growth (+20%) is NEVER changed by this function.
 */
export function realCapitalGrowthPct(
  nominalGrowthPct: number,
  inflationPct: number,
): number {
  return nominalGrowthPct - inflationPct;
}

/**
 * Real Total Return — nominal total return adjusted for inflation context.
 *
 * Example:
 *   Total Return:  +18%
 *   Inflation:      5%
 *   Real Return:  +13%
 *
 * The original Total Return (+18%) is NEVER changed by this function.
 */
export function realTotalReturnPct(
  nominalReturnPct: number,
  inflationPct: number,
): number {
  return nominalReturnPct - inflationPct;
}

/**
 * Weighted average inflation across multiple properties by invested capital.
 * Used for portfolio-level real return calculation.
 *
 * @param properties - Array of { inflationRate: number | null; investedCapital: number }
 * @returns Weighted average inflation rate, or null if no inflation data available
 */
export function weightedPortfolioInflation(
  properties: Array<{ inflationRate: number | null; investedCapital: number }>,
): number | null {
  const eligible = properties.filter(
    (p) => p.inflationRate !== null && p.investedCapital > 0,
  );
  if (eligible.length === 0) return null;

  const totalCapital = eligible.reduce((sum, p) => sum + p.investedCapital, 0);
  if (totalCapital === 0) return null;

  const weighted = eligible.reduce(
    (sum, p) => sum + (p.inflationRate! * p.investedCapital) / totalCapital,
    0,
  );
  return weighted;
}

export function simulate(inputs: CalculatorInputs): CalculatorResult {
  const {
    purchasePrice,
    renovationCost,
    downPaymentPct,
    interestRate,
    termYears,
    monthlyRent,
    monthlyExpenses,
    appreciationPct,
    inflationPct,
    rentGrowthPct,
    holdingYears,
  } = inputs;

  const downPayment = purchasePrice * (downPaymentPct / 100);
  const loanAmount = Math.max(0, purchasePrice - downPayment);
  const monthlyMortgage = monthlyMortgagePayment(loanAmount, interestRate, termYears * 12);
  const totalInvested = downPayment + renovationCost;

  const monthlyCF = monthlyRent - monthlyExpenses - monthlyMortgage;
  const annualCF = monthlyCF * 12;
  const roiVal = roi({ annualNetCashFlow: annualCF, totalInvested });
  const capRateVal = capRate({
    annualNetOperatingIncome: (monthlyRent - monthlyExpenses) * 12,
    currentValue: purchasePrice,
  });
  const paybackVal = paybackPeriod({
    totalInvested,
    annualNetCashFlow: annualCF,
  });

  const yearly: CalculatorResult["yearly"] = [];
  let cumulative = -totalInvested;
  let propertyValue = purchasePrice;
  const income = monthlyRent * 12;
  const annualExpenses = monthlyExpenses * 12;
  const annualMortgage = monthlyMortgage * 12;

  const cashFlowsForIrr: number[] = [-totalInvested];

  for (let y = 1; y <= Math.max(1, holdingYears); y++) {
    const yearIncome = income * Math.pow(1 + rentGrowthPct / 100, y - 1);
    const yearExpenses = annualExpenses * Math.pow(1 + inflationPct / 100, y - 1);
    const yearCF = yearIncome - yearExpenses - annualMortgage;
    cumulative += yearCF;
    propertyValue = purchasePrice * Math.pow(1 + appreciationPct / 100, y);
    yearly.push({
      year: y,
      income: yearIncome,
      expenses: yearExpenses,
      mortgage: annualMortgage,
      cashFlow: yearCF,
      cumulativeCashFlow: cumulative,
      propertyValue,
      realCashFlow: inflationAdjusted(yearCF, inflationPct, y),
    });
    cashFlowsForIrr.push(yearCF);
  }
  // Add terminal sale proceeds for IRR (approximation)
  if (cashFlowsForIrr.length > 1) {
    cashFlowsForIrr[cashFlowsForIrr.length - 1] += propertyValue;
  }
  const irrVal = irr({ cashFlows: cashFlowsForIrr });

  let verdict: CalculatorResult["verdict"] = "poor";
  if (roiVal >= 10) verdict = "excellent";
  else if (roiVal >= 6) verdict = "good";
  else if (roiVal >= 3) verdict = "fair";

  return {
    totalInvested,
    loanAmount,
    monthlyMortgage,
    monthlyCashFlow: monthlyCF,
    annualCashFlow: annualCF,
    roi: roiVal,
    capRate: capRateVal,
    paybackYears: paybackVal,
    irr: irrVal,
    yearly,
    verdict,
  };
}
