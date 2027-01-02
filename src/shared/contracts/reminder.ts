import { z } from "zod";

export const REMINDER_FREQUENCIES = ["once", "weekly", "monthly"] as const;

/** Reminder contracts, shared by all sections and the future mobile app. */
export const reminderContracts = {
  create: z.object({
    source: z.enum(["custom", "goal"]).default("custom"),
    source_id: z.uuid().nullable().optional(),
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().max(500).nullable().optional(),
    frequency: z.enum(REMINDER_FREQUENCIES).default("monthly"),
    day_of_month: z.number().int().min(1).max(28).nullable().optional(),
    due_on: z.string(), // ISO date
  }),
  row: z.object({
    id: z.uuid(),
    source: z.enum(["custom", "goal"]),
    source_id: z.string().nullable(),
    title: z.string(),
    body: z.string().nullable(),
    frequency: z.enum(REMINDER_FREQUENCIES),
    day_of_month: z.number().nullable(),
    due_on: z.string(),
    snoozed_until: z.string().nullable(),
    done_at: z.string().nullable(),
  }),
} as const;

export type Reminder = z.output<typeof reminderContracts.row>;
export type ReminderInput = z.input<typeof reminderContracts.create>;
