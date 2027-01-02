import { supabase } from "@/shared/supabase/client";
import { reminderContracts, type Reminder, type ReminderInput } from "@/shared/contracts";
import { firstDue, nextDue, toIso, type Frequency } from "../logic/schedule";

// The reminders table is newer than the generated Supabase types.
const db = supabase as any;
const COLS = "id,source,source_id,title,body,frequency,day_of_month,due_on,snoozed_until,done_at";

export async function listReminders(): Promise<Reminder[]> {
  const { data, error } = await db.from("reminders").select(COLS).is("done_at", null);
  if (error) throw error;
  return reminderContracts.row.array().parse(data ?? []);
}

async function userId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

export async function createReminder(input: ReminderInput): Promise<void> {
  const payload = reminderContracts.create.parse(input);
  const { error } = await db.from("reminders").insert({ ...payload, user_id: await userId() });
  if (error) throw error;
}

export async function updateReminder(id: string, input: ReminderInput): Promise<void> {
  const payload = reminderContracts.create.parse(input);
  const { error } = await db.from("reminders").update({ ...payload, snoozed_until: null }).eq("id", id);
  if (error) throw error;
}

export async function deleteReminder(id: string): Promise<void> {
  const { error } = await db.from("reminders").delete().eq("id", id);
  if (error) throw error;
}

/** "Read": a repeating reminder moves to its next date, a one-time one is finished. */
export async function markReminderRead(r: Reminder): Promise<void> {
  const next = nextDue(r.frequency as Frequency, r.day_of_month, r.due_on, new Date());
  const patch = next
    ? { due_on: next, snoozed_until: null }
    : { done_at: new Date().toISOString(), snoozed_until: null };
  const { error } = await db.from("reminders").update(patch).eq("id", r.id);
  if (error) throw error;
}

/** "Tomorrow": hides the reminder until the next day. */
export async function snoozeReminder(id: string): Promise<void> {
  const t = new Date();
  const tomorrow = toIso(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1));
  const { error } = await db.from("reminders").update({ snoozed_until: tomorrow }).eq("id", id);
  if (error) throw error;
}

/**
 * Turns the monthly reminder of a goal on (day 1..28) or off (null). One reminder per goal.
 */
export async function setGoalReminder(
  goalId: string,
  title: string,
  dayOfMonth: number | null,
): Promise<void> {
  if (dayOfMonth === null) {
    const { error } = await db.from("reminders").delete().eq("source", "goal").eq("source_id", goalId);
    if (error) throw error;
    return;
  }
  const row = {
    user_id: await userId(),
    source: "goal",
    source_id: goalId,
    title,
    frequency: "monthly",
    day_of_month: dayOfMonth,
    due_on: firstDue("monthly", dayOfMonth, new Date()),
    snoozed_until: null,
    done_at: null,
  };
  const { error } = await db.from("reminders").upsert(row, { onConflict: "user_id,source,source_id" });
  if (error) throw error;
}
