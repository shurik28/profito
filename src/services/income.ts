import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Income = Database["public"]["Tables"]["income"]["Row"];
export type IncomeInsert = Database["public"]["Tables"]["income"]["Insert"];

export async function listIncome(propertyId?: string): Promise<Income[]> {
  let q = supabase.from("income").select("*").order("received_on", { ascending: false });
  if (propertyId) q = q.eq("property_id", propertyId);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function createIncome(input: Omit<IncomeInsert, "user_id">) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { data, error } = await supabase
    .from("income")
    .insert({ ...input, user_id: u.user.id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteIncome(id: string) {
  const { error } = await supabase.from("income").delete().eq("id", id);
  if (error) throw error;
}
