import type { UsageStatus } from "@/features/properties/services/properties";

/**
 * Money spent on a property counts as an INVESTMENT (it raises what you put in) rather than a
 * running cost when either:
 *  - the person marked it as a property improvement ("capital"), or
 *  - the property is not ready yet (renovating / not ready): until it is handed over, every
 *    expense is part of getting it into service.
 * Everything else is an operating expense and reduces monthly profit.
 */
const NOT_READY: ReadonlyArray<UsageStatus> = ["renovating", "not_ready"];

export function isInvestmentExpense(
  expense: { expense_type?: string | null },
  property?: { usage_status?: UsageStatus | null } | null,
): boolean {
  if (expense.expense_type === "capital") return true;
  return !!property?.usage_status && NOT_READY.includes(property.usage_status);
}

/** Total put into a property: price, renovation entered on the property, and investment expenses. */
export function investedCapital(
  property: {
    purchase_price?: number | null;
    renovation_cost?: number | null;
    usage_status?: UsageStatus | null;
  },
  expenses: Array<{ expense_type?: string | null; amount: number | string }>,
): number {
  const extra = expenses
    .filter((e) => isInvestmentExpense(e, property))
    .reduce((sum, e) => sum + Number(e.amount), 0);
  return Number(property.purchase_price ?? 0) + Number(property.renovation_cost ?? 0) + extra;
}
