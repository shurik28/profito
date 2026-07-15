import { z } from "zod";

/**
 * Transaction contracts for Income and Expenses.
 */
export const transactionContracts = {
  /** Schema for creating an income */
  createIncome: z.object({
    property_id: z.string().uuid(),
    amount: z.number().positive(),
    received_on: z.string().optional(), // ISO date
    source: z.enum(["rent", "other"]).default("rent"),
    notes: z.string().optional(),
  }),

  /** Schema for creating an expense */
  createExpense: z.object({
    property_id: z.string().uuid().optional(), // optional because it could be a portfolio-level expense
    amount: z.number().positive(),
    category: z
      .enum([
        "utilities",
        "repairs",
        "insurance",
        "taxes",
        "mortgage",
        "furniture",
        "maintenance",
        "other",
      ])
      .default("other"),
    tax_category_id: z.string().uuid().optional(),
    spent_on: z.string().optional(), // ISO date
    recurring: z.boolean().default(false),
    frequency: z.enum(["monthly", "yearly"]).optional(),
    notes: z.string().optional(),
  }),
} as const;
