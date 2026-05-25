import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Expense = Database["public"]["Tables"]["expenses"]["Row"];
export type ExpenseInsert = Database["public"]["Tables"]["expenses"]["Insert"];
export type ExpenseCategory = Database["public"]["Enums"]["expense_category"];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "utilities",
  "repairs",
  "insurance",
  "taxes",
  "mortgage",
  "furniture",
  "maintenance",
  "other",
];

export async function listExpenses(params?: {
  propertyId?: string;
  from?: string;
  to?: string;
}): Promise<Expense[]> {
  let q = supabase
    .from("expenses")
    .select("*")
    .order("spent_on", { ascending: false });
  if (params?.propertyId) q = q.eq("property_id", params.propertyId);
  if (params?.from) q = q.gte("spent_on", params.from);
  if (params?.to) q = q.lte("spent_on", params.to);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function createExpense(input: Omit<ExpenseInsert, "user_id">) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { data, error } = await supabase
    .from("expenses")
    .insert({ ...input, user_id: u.user.id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteExpense(id: string) {
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) throw error;
}
