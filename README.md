# Profito

Profito is a modern, calm, and guided property intelligence platform. It helps property owners track their portfolio, understand their investments, and see their real ROI without feeling like they are using a complicated corporate ERP system.

## Stack
- **Framework**: TanStack Start (SSR, File-based routing)
- **UI**: React 19, shadcn/ui, Tailwind CSS v4
- **Backend/Auth**: Supabase
- **Architecture**: Feature-based modular structure (Vibe pattern)

## Architecture

The application is structured to ensure strict separation of concerns, scalability, and easy sharing of contracts for a future mobile app.

- `src/features/` - Feature modules (e.g., properties, dashboard, auth, expenses, analytics).
  - Each feature has its own `components/`, `services/`, and `hooks/`.
- `src/shared/` - Global code that any feature can depend on.
  - `contracts/` - Zod schemas defining our API/data boundaries. (Shared with mobile).
  - `types/` - Shared TypeScript types.
  - `supabase/` - Database client and auth middlewares.
  - `i18n/` - Localization.
  - `lib/` - Shared utilities.
- `src/components/shared/` - App-wide layout components (TopBar, AppSidebar).
- `src/components/ui/` - shadcn/ui generic primitives.
- `src/routes/` - TanStack Start file-based routing. Routes wire up features but shouldn't contain heavy logic.

## Deployment
Profito is deployed to Hostinger using a custom Node.js server wrapper (`start-server.js`).

1. `npm install`
2. `npm run build`
3. The server starts via `node start-server.js`.
