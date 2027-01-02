import { supabase } from "@/shared/supabase/client";
import { goalContracts, type ContributionInput, type Goal, type GoalInput } from "@/shared/contracts";

// The goals table is newer than the generated Supabase types.
const db = supabase as any;

export async function listGoals(): Promise<Goal[]> {
  const { data, error } = await db
    .from("financial_goals")
    .select("id,name,kind,target_amount,target_date,monthly_contribution,expected_return_pct,notes,paused_at,created_at")
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  if (error) throw error;
  const rows = goalContracts.row.array().parse(data ?? []);
  const { data: contribs, error: cErr } = await db.from("goal_contributions").select("goal_id,amount,made_on");
  if (cErr) throw cErr;
  const monthStart = new Date().toISOString().slice(0, 8) + "01";
  const saved = new Map<string, number>();
  const month = new Map<string, number>();
  for (const c of contribs ?? []) {
    saved.set(c.goal_id, (saved.get(c.goal_id) ?? 0) + Number(c.amount));
    if (c.made_on >= monthStart) {
      month.set(c.goal_id, (month.get(c.goal_id) ?? 0) + Number(c.amount));
    }
  }
  return rows.map((r) => ({ ...r, saved: saved.get(r.id) ?? 0,
    saved_this_month: month.get(r.id) ?? 0 }));
}

export async function createGoal(input: GoalInput): Promise<string> {
  const payload = goalContracts.create.parse(input);
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not signed in");
  const { data, error } = await db
    .from("financial_goals")
    .insert({ ...payload, user_id: u.user.id })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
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
  await db.from("reminders").delete().eq("source", "goal").eq("source_id", id);
}

/** Records money the person set aside for one goal. */
export async function addContribution(input: ContributionInput): Promise<void> {
  const payload = goalContracts.contribute.parse(input);
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not signed in");
  const { error } = await db.from("goal_contributions").insert({ ...payload, user_id: u.user.id });
  if (error) throw error;
}

/** A paused goal stays in the list but sends no reminders. */
export async function setGoalPaused(id: string, paused: boolean): Promise<void> {
  const { error } = await db
    .from("financial_goals")
    .update({ paused_at: paused ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw error;
}
