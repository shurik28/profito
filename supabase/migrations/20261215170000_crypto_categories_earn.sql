-- Crypto section: coin categories and a separate Earn list.
-- Categories are intentionally limited to three for a calm UX.

alter table public.holdings
  add column if not exists category text not null default 'altcoin';

alter table public.holdings
  add constraint holdings_category_check
  check (category in ('bitcoin', 'stable', 'altcoin'));

-- One row per coin amount placed in Earn (flexible, locked, staking...).
-- The amount is a part of holdings.quantity, so totals never double count.
create table public.earn_positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid not null references public.holdings(asset_id) on delete cascade,
  kind text not null default 'flexible'
    check (kind in ('flexible', 'locked', 'staking', 'other')),
  platform text,
  quantity numeric not null check (quantity > 0),
  apy_pct numeric check (apy_pct >= 0),
  start_date date,
  end_date date,
  accrued numeric not null default 0 check (accrued >= 0),
  status text not null default 'active' check (status in ('active', 'closed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create index earn_positions_user_idx on public.earn_positions (user_id);
create index earn_positions_asset_idx on public.earn_positions (asset_id);

alter table public.earn_positions enable row level security;

create policy "own earn_positions all" on public.earn_positions
  for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.holdings h
      where h.asset_id = earn_positions.asset_id and h.user_id = auth.uid()
    )
  );

create trigger earn_positions_updated_at
  before update on public.earn_positions
  for each row execute function public.set_updated_at();

-- Active Earn amounts for one coin must not exceed what the user holds.
create function public.earn_positions_check_quantity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'active' and (
    select coalesce(sum(quantity), 0) from public.earn_positions
    where asset_id = new.asset_id and status = 'active' and id <> new.id
  ) + new.quantity > (select quantity from public.holdings where asset_id = new.asset_id) then
    raise exception 'Earn quantity exceeds the holding quantity';
  end if;
  return new;
end;
$$;

create trigger earn_positions_check_quantity
  before insert or update on public.earn_positions
  for each row execute function public.earn_positions_check_quantity();
