import { z } from "zod";

/**
 * Auth API contracts.
 * Shared between web and mobile apps.
 */
export const authContracts = {
  /** Email + password sign up */
  signUp: z.object({
    email: z.string().email(),
    password: z.string().min(8).max(72),
  }),

  /** Email + password sign in */
  signIn: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),

  /** Password reset request */
  resetPassword: z.object({
    email: z.string().email(),
  }),
} as const;
