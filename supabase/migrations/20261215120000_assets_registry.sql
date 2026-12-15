-- Assets registry (blueprint sections 3, 11). Additive: creates new objects and
-- COPIES existing data (properties, mortgages). Nothing is modified or deleted
-- in existing tables. Idempotent (safe to re-run).
--
-- Real estate details stay in public.properties for now: assets.id = properties.id
-- (1:1 by id), so existing foreign keys and screens keep working during the transition.

-- 1. Reference: asset types (shared, read-only for clients) -------------------
create table if not exists public.asset_types (
  key text primary key,
  "group" text not null check ("group" in
    ('real_estate','financial','crypto','deposit','cash','other')),
  label_key text not null,
  sort_order int not null default 0
);
alter table public.asset_types enable row level security;
drop policy if exists "asset types read" on public.asset_types;
create policy "asset types read" on public.asset_types for select to authenticated using (true);

insert into public.asset_types (key, "group", label_key, sort_order) values
  ('apartment','real_estate','asset.type.apartment',10),
  ('house','real_estate','asset.type.house',11),
  ('commercial','real_estate','asset.type.commercial',12),
  ('land','real_estate','asset.type.land',13),
  ('stock','financial','asset.type.stock',20),
  ('etf','financial','asset.type.etf',21),
  ('bond','financial','asset.type.bond',22),
  ('crypto','crypto','asset.type.crypto',30),
  ('deposit','deposit','asset.type.deposit',40),
  ('bank_account','cash','asset.type.bank_account',50),
  ('cash','cash','asset.type.cash',51),
  ('foreign_currency','cash','asset.type.foreign_currency',52),
  ('vehicle','other','asset.type.vehicle',60),
  ('business','other','asset.type.business',61),
  ('collectible','other','asset.type.collectible',62),
  ('other','other','asset.type.other',69)
on conflict (key) do nothing;

-- 2. Assets ------------------------------------------------------------------
create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type_key text not null references public.asset_types(key),
  name text not null,
  currency text not null default 'USD',
  acquired_on date,
  cost_basis numeric(18,2),
  status text not null default 'active' check (status in ('active','sold','archived')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists assets_user_idx on public.assets(user_id, type_key);
alter table public.assets enable row level security;
drop policy if exists "own assets all" on public.assets;
create policy "own assets all" on public.assets for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop trigger if exists assets_updated_at on public.assets;
create trigger assets_updated_at before update on public.assets
  for each row execute function public.set_updated_at();

-- 3. Valuation history (append-only in practice; corrections are new rows) -----
create table if not exists public.asset_valuations (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  value numeric(18,2) not null,
  currency text not null default 'USD',
  as_of date not null default current_date,
  source text not null default 'user_provided'
    check (source in ('actual','user_provided','market_estimated','api_imported','calculated')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists asset_valuations_asset_idx on public.asset_valuations(asset_id, as_of desc);
alter table public.asset_valuations enable row level security;
drop policy if exists "own valuations all" on public.asset_valuations;
create policy "own valuations all" on public.asset_valuations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4. Category-specific details (small tables, no universal form) ---------------
create table if not exists public.holdings (       -- stocks, ETFs, bonds, crypto
  asset_id uuid primary key references public.assets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  quantity numeric(24,8) not null default 0,
  avg_price numeric(18,8),
  price_currency text,
  custodian text
);
alter table public.holdings enable row level security;
drop policy if exists "own holdings all" on public.holdings;
create policy "own holdings all" on public.holdings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.deposit_details (
  asset_id uuid primary key references public.assets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  bank text,
  principal numeric(18,2) not null default 0,
  rate_pct numeric(7,3) not null default 0,
  start_date date,
  end_date date,
  capitalization text not null default 'none'
    check (capitalization in ('none','monthly','quarterly','yearly','at_maturity'))
);
alter table public.deposit_details enable row level security;
drop policy if exists "own deposit details all" on public.deposit_details;
create policy "own deposit details all" on public.deposit_details for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 5. Liabilities (shown as a "Debt" block on the asset; no separate menu item) ---
create table if not exists public.liabilities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid references public.assets(id) on delete set null,  -- null = personal debt
  type text not null default 'mortgage' check (type in ('mortgage','loan','personal_debt','other')),
  name text not null default '',
  currency text not null default 'USD',
  principal numeric(18,2) not null default 0,
  current_balance numeric(18,2),      -- null = unknown, consumers fall back to principal
  rate_pct numeric(7,3) not null default 0,
  start_date date,
  term_months integer,
  monthly_payment numeric(18,2),
  status text not null default 'active' check (status in ('active','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists liabilities_user_idx on public.liabilities(user_id, asset_id);
alter table public.liabilities enable row level security;
drop policy if exists "own liabilities all" on public.liabilities;
create policy "own liabilities all" on public.liabilities for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop trigger if exists liabilities_updated_at on public.liabilities;
create trigger liabilities_updated_at before update on public.liabilities
  for each row execute function public.set_updated_at();

create table if not exists public.liability_payments (
  id uuid primary key default gen_random_uuid(),
  liability_id uuid not null references public.liabilities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  paid_on date not null default current_date,
  principal_part numeric(18,2) not null default 0,
  interest_part numeric(18,2) not null default 0,
  currency text not null default 'USD',
  created_at timestamptz not null default now()
);
alter table public.liability_payments enable row level security;
drop policy if exists "own liability payments all" on public.liability_payments;
create policy "own liability payments all" on public.liability_payments for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 6. Keep properties and assets in step during the transition ------------------
create or replace function public.sync_property_to_asset()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from public.assets where id = old.id;
    return old;
  end if;
  insert into public.assets (id, user_id, type_key, name, currency, acquired_on, cost_basis)
  values (
    new.id, new.user_id,
    case when new.property_type in ('house','commercial','land') then new.property_type else 'apartment' end,
    new.name, coalesce(new.currency, 'USD'), new.purchase_date,
    nullif(coalesce(new.purchase_price,0) + coalesce(new.renovation_cost,0), 0)
  )
  on conflict (id) do update
    set name = excluded.name, currency = excluded.currency, acquired_on = excluded.acquired_on;
  return new;
end; $$;
revoke all on function public.sync_property_to_asset() from public, anon, authenticated;

drop trigger if exists properties_sync_asset on public.properties;
create trigger properties_sync_asset
  after insert or update or delete on public.properties
  for each row execute function public.sync_property_to_asset();

-- 7. Backfill (copy only; skips rows that already exist) ---------------------
insert into public.assets (id, user_id, type_key, name, currency, acquired_on, cost_basis)
select p.id, p.user_id,
       case when p.property_type in ('house','commercial','land') then p.property_type else 'apartment' end,
       p.name, coalesce(p.currency, 'USD'), p.purchase_date,
       nullif(coalesce(p.purchase_price,0) + coalesce(p.renovation_cost,0), 0)
from public.properties p
on conflict (id) do nothing;

-- Valuation: latest known estimate per property (guarded; history JSON is not trusted).
insert into public.asset_valuations (asset_id, user_id, value, currency, as_of, source, note)
select p.id, p.user_id, coalesce(p.estimated_value, p.current_value), coalesce(p.currency,'USD'),
       coalesce(p.updated_at::date, current_date), 'user_provided', 'backfill from properties'
from public.properties p
where coalesce(p.estimated_value, p.current_value) is not null
  and not exists (select 1 from public.asset_valuations v where v.asset_id = p.id);

insert into public.asset_valuations (asset_id, user_id, value, currency, as_of, source, note)
select p.id, p.user_id, (e->>'value')::numeric, coalesce(p.currency,'USD'),
       (e->>'effectiveDate')::date,
       case when e->>'source' like 'auto_%' then 'calculated' else 'user_provided' end,
       'backfill from metadata.property_value_history'
from public.properties p
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(p.metadata->'property_value_history') = 'array'
       then p.metadata->'property_value_history' else '[]'::jsonb end) e
where (e->>'value') ~ '^[0-9]+(\.[0-9]+)?$'
  and (e->>'effectiveDate') ~ '^\d{4}-\d{2}-\d{2}$'
  and not exists (
    select 1 from public.asset_valuations v
    where v.asset_id = p.id and v.as_of = (e->>'effectiveDate')::date
      and v.value = (e->>'value')::numeric);

insert into public.liabilities (id, user_id, asset_id, type, name, currency, principal,
                                rate_pct, start_date, term_months, monthly_payment)
select m.id, m.user_id, m.property_id, 'mortgage', 'Mortgage', coalesce(p.currency,'USD'),
       m.principal, m.interest_rate, m.start_date, m.term_months, m.monthly_payment
from public.mortgages m
left join public.properties p on p.id = m.property_id
on conflict (id) do nothing;

-- 8. Link transactions to assets now that the registry exists -------------------
do $$ begin
  alter table public.transactions
    add constraint transactions_asset_id_fkey
    foreign key (asset_id) references public.assets(id) on delete set null;
exception when duplicate_object then null; end $$;

-- 9. Read models for the global Dashboard -------------------------------------
create or replace view public.v_asset_value with (security_invoker = true) as
select a.id as asset_id, a.user_id, a.name, a.type_key, t."group", a.status,
       lv.value, lv.currency as value_currency, lv.as_of, lv.source as value_source
from public.assets a
join public.asset_types t on t.key = a.type_key
left join lateral (
  select v.value, v.currency, v.as_of, v.source
  from public.asset_valuations v
  where v.asset_id = a.id
  order by v.as_of desc, v.created_at desc
  limit 1
) lv on true;

-- Totals per group and currency. Cross-currency Net Worth is added with fx_rates.
create or replace view public.v_portfolio_by_group with (security_invoker = true) as
select user_id, "group", value_currency as currency,
       count(*) as assets_count, coalesce(sum(value), 0) as total_value
from public.v_asset_value
where status = 'active'
group by user_id, "group", value_currency;

create or replace view public.v_liabilities_summary with (security_invoker = true) as
select user_id, currency, count(*) as liabilities_count,
       coalesce(sum(coalesce(current_balance, principal)), 0) as total_balance
from public.liabilities
where status = 'active'
group by user_id, currency;

grant select on public.v_asset_value, public.v_portfolio_by_group, public.v_liabilities_summary
  to authenticated;
