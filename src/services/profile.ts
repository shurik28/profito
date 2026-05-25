import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export async function getMyProfile(): Promise<Profile | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", u.user.id)
    .maybeSingle();
  if (error) throw error;
  if (data) return data;
  // Ensure a profile row exists (handles legacy users without trigger fire).
  const { data: inserted, error: e2 } = await supabase
    .from("profiles")
    .insert({ id: u.user.id, full_name: u.user.user_metadata?.full_name ?? null })
    .select()
    .single();
  if (e2) throw e2;
  return inserted;
}

export async function updateProfile(patch: Partial<Profile>) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", u.user.id)
    .select()
    .single();
  if (error) throw error;
  return data;
}
