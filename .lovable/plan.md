# Property Intelligence System

A focused, multi-step evolution from "property tracker" to "investment companion." Implemented in 4 phases so each ships as a coherent improvement.

## Phase 1 — Expanded property model

**Schema** (`properties` table migration):

- `property_type` text (apartment, house, studio, commercial, land, other)
- `country` text, `city` text
- `area_sqm` numeric
- `rooms` integer
- `renovation_level` text enum-like (needs_renovation, basic, modern, premium)
- `furnished` boolean
- `purchase_date` date
- `photos` text[] (array of storage paths — gallery; `photo_url` kept as cover for backwards compat)
- `estimated_value` numeric (defaults to purchase_price on create)
- `estimated_monthly_rent` numeric (optional)

No data loss — all new columns nullable / defaulted. Existing `photo_url` becomes the first cover photo.

**Storage**: reuse `property-photos` bucket (already private + RLS-correct).

## Phase 2 — Conversational property form

Refactor `PropertyFormDialog` from a flat form into a **calm grouped layout** (still a dialog, but with collapsible sections + larger inputs, mobile-first):

1. **Basics** — name, type (pill selector), country/city
2. **Property** — area, rooms, furnished toggle, renovation level (4 pill cards: Needs renovation / Basic / Modern / Premium)
3. **Purchase** — purchase date, purchase price, renovation cost
4. **Value today** — estimated value (defaults to purchase price), helper text:
   > "This is an approximate market value. You can update it anytime."
   > Small muted teaser: _"Soon: Profito AI will estimate this automatically using local market trends."_
5. **Photos** — drag & drop multi-upload + gallery with delete (new `PropertyPhotoGallery` component)
6. **Notes**

No technical jargon. Each section gets one short subtitle.

## Phase 3 — Per-property analytics page

New route: `/_authenticated/properties/$propertyId/analytics`
Link from the property detail page ("View full analytics →").

**Default (simple) view**:

- KPI row: monthly income, monthly expenses, monthly profit, occupancy status, estimated payback (years), **Investment Health Score** badge (Strong / Stable / Moderate / Needs Attention)
- Income vs Expenses (12-month) — reuse `IncomeVsExpenseChart`
- Expense breakdown — reuse `ExpenseBreakdownChart`
- Yearly performance (profit per year bars)
- Property growth trend (estimated_value over time — initially a simple 2-point line: purchase → today)

**Advanced Analytics** (collapsed by default, "Show advanced metrics" toggle):

- ROI, Cap Rate, IRR (approximate), appreciation %, inflation-adjusted return

**Completeness banner** (top of page, dismissible per session):

- Computes % of property fields filled
- Encouraging copy: _"Add a few more details to improve your investment analysis."_
- "Complete details" button → opens edit dialog at first missing section

## Phase 4 — Market helpers & Health Score

**Rental market helper** (on property detail next to "Record rent"):

- If `estimated_monthly_rent` set → comparison chip:
  - actual ≥ 95% est → "Your rent is close to market pricing."
  - actual < 95% est → "Your rent appears below market average."
- If empty → placeholder card: _"Add an estimated market rent to compare your performance. Future premium features will include AI-powered rental analysis."_

**Investment Health Score** (`src/analytics/health.ts`):
Deterministic rule-based score (0–100) → label:

- cashflow positive (+30), ROI ≥ 6% (+25), occupancy/rent recorded last 90d (+20), expenses tracked (+15), data completeness (+10)
- 80+: Strong · 60+: Stable · 40+: Moderate · <40: Needs Attention

## Out of scope (architecture-ready, not built)

- AI value/rent estimation — leave clear TODO comments and isolated helper stubs `src/analytics/ai-estimates.ts` returning `null`
- Property comparison, ROI optimization, market monitoring

## Files

**Migration**: add columns to `properties`.

**New**:

- `src/components/app/PropertyPhotoGallery.tsx` — gallery + delete + drag-drop upload
- `src/components/app/CompletenessBanner.tsx`
- `src/components/app/HealthScoreBadge.tsx`
- `src/components/app/MarketRentHelper.tsx`
- `src/analytics/health.ts`
- `src/analytics/ai-estimates.ts` (stubs)
- `src/routes/_authenticated/properties.$propertyId.analytics.tsx`

**Edited**:

- `src/services/properties.ts` — new fields, multi-photo upload/delete helpers
- `src/components/app/PropertyFormDialog.tsx` — grouped conversational layout, new fields
- `src/routes/_authenticated/properties.$propertyId.tsx` — show new metadata, gallery, market rent helper, link to analytics
- `src/components/app/PropertyCard.tsx` — show city + health badge
- `src/i18n/en.ts` + `uk.ts` — new keys

## Technical notes

- Health score and completeness are pure functions, tested with simple unit shape (no test runner change).
- All new strings go through `t()`.
- Photo gallery uses signed URLs via existing `usePropertyPhoto` pattern — extend to arrays.
- Drag & drop uses native HTML5 `ondrop` (no new deps).
- "Advanced Analytics" toggle persists in `localStorage` (`profito.analytics.advanced`).
