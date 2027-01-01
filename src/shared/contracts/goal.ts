import { z } from "zod";

export const GOAL_KINDS = ["savings", "freedom", "purchase", "other"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

/** Financial goal contracts. Money is always USD (base currency). */
export const goalContracts = {
  create: z.object({
    name: z.string().trim().min(1).max(80),
    kind: z.enum(GOAL_KINDS).default("savings"),
    target_amount: z.number().positive(),
    target_date: z.string().nullable().optional(), // ISO date
    monthly_contribution: z.number().min(0).default(0),
    expected_return_pct: z.number().min(-20).max(50).default(5),
  }),
  row: z.object({
    id: z.uuid(),
    name: z.string(),
    kind: z.enum(GOAL_KINDS),
    target_amount: z.coerce.number(),
    target_date: z.string().nullable(),
    monthly_contribution: z.coerce.number(),
    expected_return_pct: z.coerce.number(),
    created_at: z.string(),
  }),
} as const;

export type GoalInput = z.input<typeof goalContracts.create>;
export type Goal = z.output<typeof goalContracts.row>;
