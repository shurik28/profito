-- Financial planning: a goal can be paused (no reminders) and resumed. Additive only.
-- Apply only after the owner's explicit OK.
alter table public.financial_goals add column if not exists paused_at timestamptz;
