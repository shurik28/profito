# Guided Onboarding & Landing Trust Section

A premium, conversational onboarding wizard plus a trust block on the landing page. Keeps all existing data model and advanced features untouched.

## Scope

1. **Landing trust section** (`src/routes/index.tsx`) — add a "Your data is private" block with shield iconography and encryption messaging.
2. **New onboarding route** `/onboarding` — 13 step wizard, mobile-first, one question per screen, progress bar, smooth transitions.
3. **Entry point** — first-time users (no properties yet) get redirected/offered onboarding from the dashboard `OnboardingHero`. Add a "Start guided setup" CTA alongside existing "Add property" / "Load demo".
4. **Persistence** — on the final step, create the property (+ optional mortgage, expenses, initial income) using existing services. Save currency + investment goal to `profiles` (currency already exists; goal stored in `profiles.metadata`-like field — actually `profiles` has no metadata, so we'll store goal in `localStorage` for now to avoid a migration unless you want one).
5. **Analysis loading screen** — animated transition (3–4s) with rotating supportive copy, soft gradient, floating cards.

## Out of scope (this turn)
- Reworking PropertyFormDialog, ExpenseFormDialog, calculator, or dashboard internals (dashboard already simplified previously).
- Multi-property onboarding loops — first property only; "add more later" messaging matches Screen 4.
- DB migration for storing `investment_goal` — will use profile update for currency, localStorage for goal. Tell me if you want a migration instead.

## Wizard structure

```
src/routes/_authenticated/onboarding.tsx          (route + state machine)
src/components/onboarding/
  WizardShell.tsx                                  (progress, back/next, transitions)
  StepWelcome.tsx
  StepCurrency.tsx
  StepGoal.tsx
  StepScalability.tsx     (info-only)
  StepPropertyType.tsx
  StepLocation.tsx
  StepPrice.tsx
  StepRent.tsx
  StepExpenses.tsx
  StepFinancing.tsx
  StepConfidence.tsx
  StepAnalysisLoading.tsx
  TrustBlock.tsx                                   (reused on landing + welcome step)
  ChoiceCard.tsx, MoneyField.tsx, IconBadge.tsx    (shared primitives)
```

## State shape

```ts
type OnboardingState = {
  currency: 'USD'|'EUR'|'UAH'|'ISK'|'GBP';
  goal: 'income'|'growth'|'payoff'|'overview'|'multi';
  propertyType: 'apartment'|'house'|'commercial'|'land'|'other';
  country: string; city: string;
  purchasePrice: number;
  monthlyRent: number | null;        // null = not rented
  expenses: Record<ExpenseCategory, number>;
  financing: 'mortgage'|'cash'|'mixed';
  mortgage?: { monthlyPayment: number; interestRate: number; balance: number };
  confidence: 'exact'|'estimated'|'rough';
};
```

## Submit flow

1. `updateMyProfile({ currency })`
2. `createProperty({ name: <type> in <city>, address: city/country, purchase_price })`
3. If mortgage: `createMortgage({ ...mortgage, property_id })` (service may need a thin wrapper — will add if missing)
4. For each non-zero expense → `createExpense({ category, amount, recurring: true, frequency: 'monthly', property_id })`
5. If rent > 0 → `createIncome({ amount: rent, source: 'rent', property_id, received_on: today })`
6. Invalidate queries, navigate to `/dashboard`.

## Visual direction

- Full-screen wizard, max-w-lg centered, large padding, single primary question per screen
- `framer-motion` (already used in app? if not, fall back to Tailwind `animate-fade-in`/`animate-scale-in`)
- Progress bar at top + step counter (e.g. "3 / 12")
- Icon badge above each question (lucide icons: ShieldCheck, Coins, Target, Layers, Home, MapPin, Tag, Wallet, Receipt, Landmark, Gauge, Sparkles)
- Loading screen: rotating headlines every ~1.2s, animated gradient ring, ghost chart bars rising

## Landing trust block

Insert above footer in `src/routes/index.tsx`: ShieldCheck icon, headline "Your financial data stays yours", 3 bullets (Encrypted in transit & at rest, Visible only to you, Never shared with third parties).

Ready to build on approval.