import type { Property } from "@/features/properties/services/properties";
import type { Expense } from "@/features/expenses/services/expenses";

export interface RoiResult {
  totalInvestment: number;
  netOperatingIncome: number;
  cashOnCashReturn: number;
  grossYield: number;
}

export function calculateRoi(
  property: Property,
  expenses: Expense[],
  annualIncome: number,
): RoiResult {
  const purchasePrice = property.purchase_price ?? 0;
  const renovationCost = property.renovation_cost ?? 0;
  const totalInvestment = purchasePrice + renovationCost;

  // Sum up all expenses for the year (simplified for MVP)
  const annualExpenses = expenses.reduce((acc, curr) => acc + curr.amount, 0);

  const netOperatingIncome = annualIncome - annualExpenses;

  // Cash on Cash return = NOI / Total Investment
  const cashOnCashReturn = totalInvestment > 0 ? (netOperatingIncome / totalInvestment) * 100 : 0;

  // Gross Yield = Annual Income / Purchase Price
  const grossYield = purchasePrice > 0 ? (annualIncome / purchasePrice) * 100 : 0;

  return {
    totalInvestment,
    netOperatingIncome,
    cashOnCashReturn,
    grossYield,
  };
}
