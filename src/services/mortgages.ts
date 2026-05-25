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
