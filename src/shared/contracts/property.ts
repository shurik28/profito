import { z } from "zod";

/**
 * Property API contracts.
 * Shared between web and mobile apps.
 */
export const propertyContracts = {
  /** Schema for creating a new property */
  create: z.object({
    name: z.string().min(1).max(200),
    address: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    property_type: z.string().optional().default("apartment"),
    area: z.number().positive().optional(),
    build_year: z.number().int().positive().optional(),
    epc_rating: z.string().optional(),
    purchase_price: z.number().positive().optional(),
    purchase_date: z.string().optional(),
    current_value: z.number().positive().optional(),
    monthly_rent: z.number().nonnegative().optional(),
    currency: z.string().length(3).default("ISK"),
    usage_status: z.enum(["rented", "personal", "vacant", "renovation"]).default("rented"),
  }),

  /** Schema for updating a property */
  update: z.object({
    id: z.string().uuid(),
    name: z.string().min(1).max(200).optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    property_type: z.string().optional(),
    area: z.number().positive().optional(),
    build_year: z.number().int().positive().optional(),
    epc_rating: z.string().optional(),
    purchase_price: z.number().positive().optional(),
    current_value: z.number().positive().optional(),
    monthly_rent: z.number().nonnegative().optional(),
    currency: z.string().length(3).optional(),
    usage_status: z.enum(["rented", "personal", "vacant", "renovation"]).optional(),
  }),
} as const;
