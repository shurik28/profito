import { supabase } from "@/shared/supabase/client";
import { goalContracts, type Goal, type GoalInput } from "@/shared/contracts";

// The goals table is newer than the generated Supabase types.
const db = supabase as any;

export async function listGoals(): Promise<Goal[]> {
  const { data, error } = await db
    .from("financial_goals")
    .select("id,name,kind,target_amount,target_date,current_amount,monthly_contribution,expected_return_pct,notes,created_at")
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return goalContracts.row.array().parse(data ?? []);
}

export async function createGoal(input: GoalInput): Promise<void> {
  const payload = goalContracts.create.parse(input);
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not signed in");
  const { error } = await db.from("financial_goals").insert({ ...payload, user_id: u.user.id });
  if (error) throw error;
}

export async function updateGoal(id: string, input: GoalInput): Promise<void> {
  const payload = goalContracts.create.parse(input);
  const { error } = await db
    .from("financial_goals")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/** Goals are archived, never hard-deleted. */
export async function archiveGoal(id: string): Promise<void> {
  const { error } = await db
    .from("financial_goals")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}
