import { supabase } from "@/shared/supabase/client";
import type { Database } from "@/shared/supabase/types";
import { createEvent } from "@/features/dashboard/services/events";

export type Expense = Database["public"]["Tables"]["expenses"]["Row"];
export type ExpenseInsert = Database["public"]["Tables"]["expenses"]["Insert"];
export type ExpenseCategory = Database["public"]["Enums"]["expense_category"];
export type RecurringExpense = Database["public"]["Tables"]["recurring_expenses"]["Row"];
export type RecurringExpenseInsert = Database["public"]["Tables"]["recurring_expenses"]["Insert"];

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
  const { data: u } = await supabase.auth.getUser();
  if (u.user) {
    await supabase.rpc("process_recurring_expenses", { p_user_id: u.user.id });
  }
  let q = supabase
    .from("expenses")
    .select("*, tax_category:tax_categories(default_name)")
    .order("spent_on", { ascending: false });
  if (params?.propertyId) q = q.eq("property_id", params.propertyId);
  if (params?.from) q = q.gte("spent_on", params.from);
  if (params?.to) q = q.lte("spent_on", params.to);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function createExpense(input: Omit<ExpenseInsert, "id" | "created_at" | "user_id">) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  // @ts-expect-error tax_category_id added in migration, will be typed after generation
  const payload = { ...input, user_id: u.user.id, tax_category_id: input.tax_category_id };
  const { data, error } = await supabase.from("expenses").insert(payload).select().single();
  if (error) throw error;

  createEvent({
    property_id: data.property_id,
    event_type: "expense_added",
    title: "Expense Added",
    description: `Added $${data.amount} for ${data.category}.`,
    amount: data.amount,
    metadata: { category: data.category },
  }).catch(console.error);

  return data;
}

export async function deleteExpense(id: string) {
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) throw error;
}

export async function listRecurringExpenses(propertyId?: string): Promise<RecurringExpense[]> {
  let q = supabase.from("recurring_expenses").select("*").order("created_at", { ascending: false });
  if (propertyId) q = q.eq("property_id", propertyId);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function createRecurringExpense(input: Omit<RecurringExpenseInsert, "user_id">) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { data, error } = await supabase
    .from("recurring_expenses")
    .insert({ ...input, user_id: u.user.id })
    .select()
    .single();
  if (error) throw error;

  await supabase.from("expenses").insert({
    amount: data.amount,
    category: data.category,
    spent_on: data.start_date,
    property_id: data.property_id,
    user_id: u.user.id,
    recurring: true,
    metadata: { recurring_expense_id: data.id },
    notes: data.notes,
    // @ts-expect-error tax_category_id added in migration
    tax_category_id: (input as any).tax_category_id,
  });

  createEvent({
    property_id: data.property_id,
    event_type: "recurring_expense_created",
    title: "Recurring Expense Added",
    description: `Added ${data.frequency} recurring expense for ${data.category}.`,
    amount: data.amount,
    metadata: { frequency: data.frequency, category: data.category },
  }).catch(console.error);

  return data;
}

export async function updateRecurringExpense(
  id: string,
  input: Partial<Omit<RecurringExpenseInsert, "id" | "user_id">>,
) {
  const { data: existing } = await supabase
    .from("recurring_expenses")
    .select("*")
    .eq("id", id)
    .single();

  const { error } = await supabase.from("recurring_expenses").update(input).eq("id", id);
  if (error) throw error;

  if (existing && input.status && existing.status !== input.status) {
    createEvent({
      property_id: existing.property_id,
      event_type:
        input.status === "paused" ? "recurring_expense_paused" : "recurring_expense_updated",
      title: input.status === "paused" ? "Recurring Expense Paused" : "Recurring Expense Resumed",
      description: `Recurring expense for ${existing.category} was ${input.status}.`,
      amount: existing.amount,
      metadata: { category: existing.category },
    }).catch(console.error);
  }
}

export async function deleteRecurringExpense(id: string) {
  const { error } = await supabase.from("recurring_expenses").delete().eq("id", id);
  if (error) throw error;
}

export async function getUpcomingExpenses(
  propertyId?: string,
): Promise<(RecurringExpense & { next_date: string })[]> {
  try {
    const recurring = await listRecurringExpenses(propertyId);
    const active = recurring.filter((r) => r.status === "active");
    const upcoming = active.map((r) => {
      const nextDate = new Date(r.last_generated_date);
      // Find the next date in the future
      let iterations = 0;
      while (nextDate <= new Date() && iterations < 1000) {
        iterations++;
        if (r.frequency === "monthly") nextDate.setMonth(nextDate.getMonth() + 1);
        else if (r.frequency === "quarterly") nextDate.setMonth(nextDate.getMonth() + 3);
        else if (r.frequency === "yearly") nextDate.setFullYear(nextDate.getFullYear() + 1);
        else break;
      }
      return { ...r, next_date: nextDate.toISOString().slice(0, 10) };
    });
    return upcoming.sort((a, b) => a.next_date.localeCompare(b.next_date));
  } catch (error) {
    console.error("Failed to fetch upcoming expenses:", error);
    return [];
  }
}
