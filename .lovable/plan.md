# Rentiva — Build Plan

A premium-feeling, minimalist real estate investment tracker. Private banking aesthetic: zinc-50 surfaces, emerald (`#065f46`) accent, Inter, tabular numerals, ring borders, generous radii.

## 1. Backend (Lovable Cloud)

Enable Lovable Cloud, then create:

**Tables**

- `profiles` — id (fk auth.users), full_name, currency default 'USD', locale default 'en'
- `properties` — id, user_id, name, address, photo_url, purchase_price, renovation_cost, current_value, notes, created_at
- `mortgages` — id, property_id, principal, interest_rate, term_months, monthly_payment, start_date
- `income` — id, property_id, user_id, amount, received_on, source ('rent'|'other'), notes
- `expenses` — id, property_id, user_id, amount, category enum, spent_on, recurring bool, frequency ('monthly'|'yearly'|null), notes

**Storage:** `property-photos` bucket (public read).

**RLS:** every row scoped by `user_id` (or via property's user_id). Auto-create profile via trigger on signup.

**Auth:** email/password + Google (via Lovable broker). `/reset-password` page included.

## 2. Routing (TanStack Start)

```
src/routes/
  __root.tsx              shell + theme + sidebar layout via SidebarProvider
  index.tsx               public landing (hero + value props + CTA → /signup)
  login.tsx
  signup.tsx
  reset-password.tsx
  _authenticated.tsx      auth guard
  _authenticated/
    dashboard.tsx
    properties.tsx
    properties.$id.tsx    detail w/ income+expense history
    expenses.tsx
    analytics.tsx
    calculator.tsx
    settings.tsx
```

## 3. Design system (`src/styles.css`)

Replace tokens with the private-banking palette (light + dark):

- `--background` zinc-50 / zinc-950
- `--foreground` zinc-900 / zinc-50
- `--primary` emerald `#065f46`
- `--card` raised zinc-50 with `ring-1 ring-black/5`
- radius scale: 12 / 16 / 20px
- `.tabular-nums` utility, Inter via fontsource

Dark mode toggle via class on `<html>`, persisted in localStorage.

## 4. Components

**Layout**

- `AppSidebar` (shadcn sidebar, collapsible="icon") — Dashboard / Properties / Expenses / Analytics / Calculator / Settings
- `TopBar` — page title, theme toggle, "New Property" CTA, user menu

**Primitives**

- `KpiCard` — label, value (tabular), optional delta
- `SectionCard` — ring-1 ring-black/5 wrapper
- `PropertyCard` — photo, name, address, cash flow, ROI badge
- `Money` — formats currency by user locale
- `EmptyState`

**Charts (Recharts)**

- `ProfitTrendChart` — bar/area, emerald gradient
- `IncomeVsExpenseBars` — horizontal progress bars matching prototype
- `RoiGrowthChart`, `YearlyComparisonChart`

## 5. Pages

**Landing (`/`)** — hero "Track your real estate portfolio like a private banker", 3-feature row, CTA. Proper SEO head().

**Auth** — email/password + Google button. Simple 1-step onboarding (just name + currency) after signup.

**Dashboard** — exact composition from picked prototype: 6 KPI cards, profit chart (lg:col-span-2) + income/expense breakdown, 3-up active properties grid, "view all" link.

**Properties** — grid of cards + "Add property" dialog (name, address, photo upload, purchase price, renovation, current value, notes, optional mortgage block).

- Detail page: photo, key stats, income table, expense table, mortgage info, edit.

**Expenses** — table grouped by month, category filter chips (Utilities/Repairs/Insurance/Taxes/Mortgage/Furniture/Maintenance), monthly/yearly toggle, recurring badge, add expense dialog.

**Analytics** — computed per portfolio + per property:

- ROI = annual net cash flow / total invested
- Cap Rate = NOI / current value
- Cash Flow = income − expenses − mortgage
- Payback Period = invested / annual cash flow
- IRR (simple approximation using cash-flow series)
- Inflation-adjusted return (user-set inflation rate)

**Calculator** — controlled form (purchase price, expected rent, monthly expenses, mortgage rate/term/down, appreciation %, inflation %, holding years). Live-computed: ROI, payback period, 10-yr cash flow table, profitability verdict. No persistence (stateless tool).

**Settings** — currency, locale (en/uk scaffold), theme.

## 6. i18n

`src/lib/i18n.ts` with `en.json` (filled) and `uk.json` (stub keys). All UI strings via `t()` helper; switch reads `profiles.locale`. No runtime library yet — just typed dictionaries — keeps it light and Ukrainian-ready.

## 7. Data layer

`src/lib/*.functions.ts` — `createServerFn` for property CRUD, expense CRUD, income CRUD, dashboard summary aggregation. All gated by `requireSupabaseAuth`. TanStack Query for fetching; mutations invalidate queries.

## 8. Future-ready hooks (no implementation now)

- `src/lib/ai/` folder scaffold for AI insights (Lovable AI Gateway later)
- `src/lib/ocr/` placeholder for receipt scanning
- Property/expense schemas include `metadata jsonb` for bank integration tags
- All numeric calcs isolated in `src/lib/finance.ts` so they're testable/reusable

## Technical notes

- Charts use Recharts with emerald palette and `tabular-nums`.
- Photos uploaded to Supabase Storage; signed URLs cached.
- All money formatted via `Intl.NumberFormat(locale, { style: 'currency', currency })`.
- Mobile: sidebar collapses to icon strip; KPI grid stacks 2-cols on sm.
- Server fns thin (`*.functions.ts` only) per the import-graph rule.

## Build order

1. Enable Cloud + schema + RLS + storage
2. Design tokens + sidebar shell + theme toggle
3. Auth pages + guard + onboarding
4. Properties CRUD + dashboard summary fn
5. Dashboard page (matches prototype)
6. Expenses page + recurring logic
7. Analytics calculations + charts
8. Calculator
9. Landing + SEO + polish pass  
  
IMPORTANT TECHNICAL REQUIREMENTS:
  This application must be built as a scalable production-ready SaaS foundation, not as a simple prototype.
  ARCHITECTURE REQUIREMENTS:
  1. Code Structure
  - Use clean scalable architecture
  - Separate UI, business logic, and data layer
  - Avoid tightly coupling components with Supabase calls
  - Create reusable service layers
  Required structure:
  src/
    components/
    pages/
    layouts/
    services/
    hooks/
    lib/
    analytics/
    types/
    i18n/
  2. Supabase Integration
  - Use Supabase only through dedicated service files
  - Never place direct Supabase queries inside UI components
  - Create:
    - propertyService
    - expenseService
    - analyticsService
    - authService
  3. Database
  - Use PostgreSQL-compatible schema
  - Architecture must support future migration away from Supabase if needed
  - Use proper relational structure
  - Use UUIDs for IDs
  - Add timestamps for all records
  4. Authentication
  - Supabase Auth
  - Email/password
  - Google OAuth
  - Prepare architecture for future MFA support
  5. Localization
  - Use i18next
  - English as default
  - Ukrainian localization support
  - All text must be translatable
  - No hardcoded UI text
  6. Financial Engine
  Financial calculations must be isolated into:
  src/analytics/
  Including:
  - ROI calculations
  - Cash flow
  - Cap rate
  - IRR
  - Inflation-adjusted returns
  - Payback period
  Do not mix financial calculations with UI components.
  7. Charts & Analytics
  - Use Recharts
  - Mobile responsive charts
  - Smooth animations
  - Optimized rendering
  8. State Management
  - Use React Query or equivalent
  - Avoid prop drilling
  - Keep architecture scalable
  9. Hosting & Deployment
  The project must be exportable and deployable on:
  - Vercel
  - Docker
  - custom VPS hosting
  Avoid platform lock-in.
  10. Performance
  - Lazy loading
  - Code splitting
  - Optimized dashboard rendering
  - Mobile-first performance
  11. Design System
  Use:
  - shadcn/ui
  - Tailwind
  - reusable design tokens
  - consistent spacing and typography
  The app should feel similar to:
  - Revolut
  - Linear
  - Stripe Dashboard
  - Ramp
  12. Future Scalability
  Architecture must support future features:
  - AI insights
  - OCR receipt scanning
  - bank integrations
  - notifications
  - mobile app
  - portfolio forecasting
  - multi-user/team access
  13. Security
  - Use Row Level Security (RLS)
  - Secure Supabase policies
  - Separate user data correctly
  - GDPR-ready architecture
  14. Infrastructure Philosophy
  Prioritize:
  - maintainability
  - scalability
  - portability
  - clean code
  - future migration flexibility
  Avoid:
  - overengineering
  - deeply nested components
  - duplicated business logic
  - frontend-heavy calculations
  15. IMPORTANT
  This product is intended to evolve into a premium EU-focused investment intelligence platform.
  The architecture should support:
  - multi-country usage
  - multiple currencies
  - inflation data
  - future AI investment recommendations
  - portfolio intelligence
  Focus on simplicity for users but robustness internally.