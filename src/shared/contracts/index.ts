/**
 * Shared contracts — Zod schemas for API request/response validation.
 *
 * These schemas define the data contracts between web app and future mobile app.
 * Both platforms validate against the same schemas for type safety.
 */
export { propertyContracts } from "./property";
export { authContracts } from "./auth";
export { transactionContracts } from "./transaction";
export { taxCategoryContracts } from "./tax";
export { goalContracts, GOAL_KINDS, type Goal,
  type ContributionInput, type GoalInput, type GoalKind } from "./goal";
export { reminderContracts, REMINDER_FREQUENCIES, type Reminder, type ReminderInput } from "./reminder";
