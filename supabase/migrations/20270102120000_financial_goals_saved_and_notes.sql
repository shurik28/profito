-- Financial planning: each goal gets its own saved amount and a free comment.
-- Additive only. Apply only after the owner's explicit OK.
alter table public.financial_goals
  add column if not exists current_amount numeric not null default 0 check (current_amount >= 0),
  add column if not exists notes text check (notes is null or char_length(notes) <= 500);
