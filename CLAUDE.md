# Profito Project Instructions

Profito is not a traditional property management system.

Profito is:

- a guided investment experience
- a property intelligence platform
- a calm financial dashboard
- an investment guidance product for everyday property owners

The platform should feel:

- simple
- premium
- calm
- modern
- mobile-first
- approachable for non-financial users

Avoid turning the product into:

- accounting software
- ERP
- landlord CRM
- enterprise admin panel
- spreadsheet replacement

## Core Product Philosophy

The core UX principle is:

> Users answer simple questions. Profito handles the complexity.

Use:

- conversational UX
- progressive disclosure
- guided onboarding
- simplified terminology
- optional advanced analytics

Complexity must remain hidden by default.

Advanced users may optionally access:

- IRR
- Cap Rate
- detailed analytics
- advanced assumptions

via `Advanced Analytics` or `Expert Mode`.

## UX Rules

1. Never overload users with large forms.
2. Use guided step-by-step flows.
3. Use human language instead of finance-heavy terminology.
4. Design mobile-first.
5. Prioritize clarity over feature density.
6. Keep layouts visually calm.
7. Avoid crowded dashboards.
8. Never create an ERP feeling.
9. Use large spacing and premium card layouts.
10. Use progressive complexity.

## Onboarding Philosophy

Onboarding should:

- start before registration
- build emotional engagement first
- avoid empty dashboards
- generate the dashboard as the onboarding result

Users should:

- answer simple questions
- gradually build their investment profile
- feel guided, not overwhelmed

Registration should happen naturally after several onboarding steps.

Email verification should never block onboarding.

## Property Philosophy

Properties should feel:

- visual
- personal
- investment-oriented

Not:

- database records
- admin entities

Each property should support:

- photos
- analytics
- editable investment details
- estimated value
- estimated rental value
- investment health score

## Analytics Philosophy

Default analytics should remain beginner-friendly.

Show:

- Monthly Profit
- Portfolio Health
- Estimated Payback
- Long-Term Growth

Hide advanced finance metrics by default.

Users should feel:

> I understand my investment.

Not:

> I am reading a financial terminal.

## Technical Rules

1. Keep clean architecture.
2. Use reusable components.
3. Keep business logic separated.
4. No Supabase calls inside UI components.
5. Use service-based architecture.
6. Use typed interfaces.
7. Avoid duplicated components.
8. Avoid duplicated logic.
9. Keep analytics isolated in `src/analytics/`.
10. Future AI/intelligence logic goes into `src/intelligence/`.
11. Do NOT run build or test commands (npm run build, npm run test) automatically after changes. Only run them if explicitly requested by the user, or suggest that the user run them manually.

## Engineering Rules

Before implementing any feature, ask:

> Does this make Profito simpler or more complex?

If the feature increases cognitive load:

- simplify it
- split it
- hide it behind progressive disclosure

Avoid:

- large tables
- admin-heavy forms
- enterprise UI patterns
- overwhelming settings
- technical financial jargon

## Current Development Priorities

1. Guided onboarding flows
2. Property editing system
3. Conversational UX
4. Mobile optimization
5. Dashboard clarity
6. Analytics readability
7. Property intelligence system
8. Progressive advanced mode
9. Empty/loading states
10. Smooth animations

## Visual Direction

Design inspiration:

- Revolut
- Linear
- Stripe
- modern banking apps
- premium fintech dashboards

The UI should feel:

- calm
- intelligent
- elegant
- lightweight
- modern

Not:

- corporate ERP
- crypto dashboard
- trading terminal
- old-school SaaS
