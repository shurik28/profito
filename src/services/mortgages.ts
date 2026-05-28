import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Mortgage = Database["public"]["Tables"]["mortgages"]["Row"];
export type MortgageInsert = Database["public"]["Tables"]["mortgages"]["Insert"];

export async function createMortgage(input: Omit<MortgageInsert, "user_id">) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { data, error } = await supabase
    .from("mortgages")
    .insert({ ...input, user_id: u.user.id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getMortgageByProperty(propertyId: string): Promise<Mortgage | null> {
  const { data, error } = await supabase
    .from("mortgages")
    .select("*")
    .eq("property_id", propertyId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}

export type MortgageDraft = {
  principal: number;
  interest_rate: number;
  term_months: number;
  monthly_payment: number;
  start_date: string | null;
};

export async function upsertMortgageForProperty(
  propertyId: string,
  draft: MortgageDraft,
): Promise<Mortgage> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const existing = await getMortgageByProperty(propertyId);
  if (existing) {
    const { data, error } = await supabase
      .from("mortgages")
      .update(draft)
      .eq("id", existing.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase
    .from("mortgages")
    .insert({ ...draft, property_id: propertyId, user_id: u.user.id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteMortgageForProperty(propertyId: string): Promise<void> {
  const existing = await getMortgageByProperty(propertyId);
  if (!existing) return;
  const { error } = await supabase.from("mortgages").delete().eq("id", existing.id);
  if (error) throw error;
}

/** Standard amortizing monthly payment formula. Returns 0 for zero-rate or invalid inputs. */
export function calcMonthlyPayment(
  principal: number,
  annualRatePct: number,
  months: number,
): number {
  if (!Number.isFinite(principal) || !Number.isFinite(annualRatePct) || !Number.isFinite(months))
    return 0;
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / months;
  const pow = Math.pow(1 + r, months);
  return (principal * r * pow) / (pow - 1);
}
