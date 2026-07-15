import { z } from "zod";

/**
 * Tax Category contracts.
 */
export const taxCategoryContracts = {
  /** Schema for creating a tax category (usually admin only or predefined) */
  create: z.object({
    name_key: z.string().min(1),
    default_name: z.string().min(1),
    description: z.string().optional(),
    is_deductible: z.boolean().default(true),
  }),

  /** Schema for updating a tax category */
  update: z.object({
    id: z.string().uuid(),
    name_key: z.string().min(1).optional(),
    default_name: z.string().min(1).optional(),
    description: z.string().optional(),
    is_deductible: z.boolean().optional(),
  }),
} as const;
