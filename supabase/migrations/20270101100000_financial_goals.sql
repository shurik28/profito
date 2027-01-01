-- Financial planning, stage 0: personal goals. Additive only (one new table + RLS).
-- NOT applied to production yet: apply only after the owner's explicit OK.
create table if not exists public.financial_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  kind text not null default 'savings' check (kind in ('savings','freedom','purchase','other')),
  -- All money is stored in USD (the base currency); the UI converts for display.
  target_amount numeric not null check (target_amount > 0),
  target_date date,
  monthly_contribution numeric not null default 0 check (monthly_contribution >= 0),
  -- Expected yearly growth of the capital, in percent. Simple default, editable per goal.
  expected_return_pct numeric not null default 5 check (expected_return_pct between -20 and 50),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists financial_goals_user_idx on public.financial_goals(user_id, created_at);

alter table public.financial_goals enable row level security;
drop policy if exists "own goals all" on public.financial_goals;
create policy "own goals all" on public.financial_goals for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
