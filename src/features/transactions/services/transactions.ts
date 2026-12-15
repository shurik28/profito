import { supabase } from "@/shared/supabase/client";
import { listExpenses, deleteExpense } from "@/features/expenses/services/expenses";
import { listIncome, deleteIncome } from "@/features/expenses/services/income";
import type { AssetCategoryId } from "@/features/portfolio/categories";

export type HistoryKind = "income" | "expense";

/** One row of the unified history. Mirrors the future `v_transaction_history` view. */
export type HistoryEntry = {
  id: string;
  kind: HistoryKind;
  occurredOn: string; // yyyy-mm-dd
  amount: number;
  category: AssetCategoryId;
  /** Free-form label such as "repairs" or "rent". */
  label: string;
  propertyId: string | null;
  notes: string | null;
  /** Which table the row lives in, so edits and deletes can reach it. */
  source: "expenses" | "income";
};

/**
 * Transitional history: expenses + income. Once the blueprint's `transactions` table and
 * `v_transaction_history` view exist, only this function changes.
 */
export async function listHistory(): Promise<HistoryEntry[]> {
  const [expenses, income] = await Promise.all([listExpenses(), listIncome()]);
  const rows: HistoryEntry[] = [
    ...expenses.map<HistoryEntry>((e) => ({
      id: e.id,
      kind: "expense",
      occurredOn: e.spent_on,
      amount: Number(e.amount),
      category: "real_estate",
      label: String(e.category),
      propertyId: e.property_id ?? null,
      notes: e.notes ?? null,
      source: "expenses",
    })),
    ...income.map<HistoryEntry>((i) => ({
      id: i.id,
      kind: "income",
      occurredOn: i.received_on,
      amount: Number(i.amount),
      category: "real_estate",
      label: String((i as { source?: string }).source ?? "rent"),
      propertyId: i.property_id ?? null,
      notes: (i as { notes?: string | null }).notes ?? null,
      source: "income",
    })),
  ];
  return rows.sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
}

export async function deleteHistoryEntry(entry: Pick<HistoryEntry, "id" | "source">) {
  if (entry.source === "expenses") return deleteExpense(entry.id);
  return deleteIncome(entry.id);
}

/**
 * Roles from the blueprint's `my_roles()` RPC. Until that migration exists the call fails; then the
 * signed-in user is the owner of their own data (RLS already scopes every row to them), so they
 * count as admin.
 */
export async function getMyRoles(): Promise<string[]> {
  const { data, error } = await (
    supabase.rpc as unknown as (fn: string) => Promise<{ data: unknown; error: unknown }>
  )("my_roles");
  if (error || !Array.isArray(data)) return ["admin"];
  return data.map(String);
}
