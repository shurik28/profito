-- Global reminders shared by every section (goals first, custom ones from the bell).
-- Additive only. Apply only after the owner's explicit OK.
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Which section owns the reminder; source_id points at its row (for example a goal).
  source text not null default 'custom' check (source in ('custom','goal')),
  source_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text check (body is null or char_length(body) <= 500),
  frequency text not null default 'monthly' check (frequency in ('once','weekly','monthly')),
  day_of_month smallint check (day_of_month between 1 and 28),
  -- Next date the reminder is due. Marking it read moves it to the following occurrence.
  due_on date not null,
  snoozed_until date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists reminders_source_uniq
  on public.reminders(user_id, source, source_id); -- nulls stay distinct: custom reminders are unlimited
create index if not exists reminders_user_due_idx on public.reminders(user_id, due_on);

alter table public.reminders enable row level security;
drop policy if exists "own reminders all" on public.reminders;
create policy "own reminders all" on public.reminders for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
