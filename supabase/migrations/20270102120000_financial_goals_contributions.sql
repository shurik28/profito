-- Financial planning: a free comment per goal and a log of money set aside for each goal.
-- Additive only. Apply only after the owner's explicit OK.
alter table public.financial_goals
  add column if not exists notes text check (notes is null or char_length(notes) <= 500);

create table if not exists public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.financial_goals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  -- USD (base currency), like every stored amount.
  amount numeric not null check (amount > 0),
  made_on date not null default current_date,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists goal_contributions_goal_idx on public.goal_contributions(goal_id, made_on);

alter table public.goal_contributions enable row level security;
drop policy if exists "own contributions all" on public.goal_contributions;
create policy "own contributions all" on public.goal_contributions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
