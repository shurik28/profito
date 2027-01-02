# Profito Roadmap & Ideas

This document tracks future product ideas, feature requests, and architectural improvements. 

**Workflow:**
1. **Idea Generation**: Add new ideas to the "Backlog" with a `Draft` status.
2. **Council Review**: Run complex ideas through the AI Council (use keywords like *council this*, *debate this*, or *run the council*) to get a 360-degree analysis.
3. **Refinement**: Update the idea based on the council's verdict.
4. **Execution**: Move to `In Progress` when development starts, and `Done` when completed.

## Tracker

| Feature / Idea | Priority | Status | Description |
| :--- | :---: | :---: | :--- |
| **Smart Prompts (Property Page)** | Medium | Draft | Instead of forcing a popup immediately after adding a property, show a smart, contextual prompt on the property's page suggesting the user to "Add a Tenant" if none exists. |
| **UX Improvements (Property Form)** | Medium | Draft | Make PropertyFormDialog more user-friendly by organizing fields into logical tabs instead of a 3-step wizard. This will eliminate the need to click through all 3 steps just to view all fields. 
| **Financial Planning: Stage 0 (foundation)** | High | Done | `financial_goals` and contributions tables with RLS, Zod contracts (`src/shared/contracts/goal.ts`), forecast logic with tests (`src/features/analytics/logic/forecast.ts`). Migrations applied in prod. |
| **Financial Planning: Stage 1 (screen)** | High | Done | `/planning` page: capital today, goal cards with status, estimated date and how much to add per month, "Set aside" contributions, pause/resume goals, growth hidden under Advanced. |
| **Notifications & Reminders** | High | Done | Notification center, monthly goal reminders (remind day per goal), custom one-off/weekly/monthly reminders, "remind me tomorrow", mobile "More" menu. |
| **Financial Planning: next stages** | Medium | Draft | Inflation, scenarios, Net Worth forecast with liabilities. |

---

## Priorities & Statuses

**Priorities:**
- `High`: Blocks core value or critical user flows.
- `Medium`: Important enhancement, good for next major iterations.
- `Low`: Nice-to-have, low impact or high effort for low reward.

**Statuses:**
- `Draft`: Initial idea, needs thought.
- `Council Review`: Currently being debated/analyzed by the AI Council.
- `Accepted`: Ready to be built.
- `In Progress`: Currently being developed.
- `Done`: Implemented and shipped.
