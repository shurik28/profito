-- Roles + transaction history (blueprint section 12).
-- Additive only: creates new objects, does not modify or delete existing data.

-- 1. Roles ------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('admin', 'user');
exception when duplicate_object then null; end $$;

create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;

drop policy if exists "read own roles" on public.user_roles;
create policy "read own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid());
-- No INSERT/UPDATE/DELETE policies: roles are granted only by service_role
-- (SQL Editor / migrations), so a client can never promote itself.

create or replace function public.has_role(_user uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user and role = _role);
$$;
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.my_roles()
returns setof public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.user_roles where user_id = auth.uid();
$$;
revoke all on function public.my_roles() from public, anon;
grant execute on function public.my_roles() to authenticated, service_role;

-- 2. Transactions (append-only for regular users) ------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid,                       -- FK added when the assets registry lands
  account_id uuid,
  type text not null check (type in
    ('income','expense','transfer','invest_buy','invest_sell','debt_payment','interest')),
  expense_type text check (expense_type in ('operating','capital')),
  amount numeric(14,2) not null,
  currency text not null default 'USD',
  fx_rate_to_base numeric(18,8),
  occurred_on date not null default current_date,
  category text,
  notes text,
  source text not null default 'user_provided'
    check (source in ('user_provided','recurring','imported','calculated')),
  ref_table text,
  ref_id uuid,
  reverses_id uuid references public.transactions(id),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expense_type is null or type = 'expense')
);
create index if not exists transactions_user_id_idx on public.transactions(user_id, occurred_on desc);
create index if not exists transactions_asset_id_idx on public.transactions(asset_id);

alter table public.transactions enable row level security;

drop policy if exists "tx read own" on public.transactions;
create policy "tx read own" on public.transactions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "tx insert own" on public.transactions;
create policy "tx insert own" on public.transactions
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "tx update admin" on public.transactions;
create policy "tx update admin" on public.transactions
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin') and user_id = auth.uid())
  with check (public.has_role(auth.uid(), 'admin') and user_id = auth.uid());

drop policy if exists "tx delete admin" on public.transactions;
create policy "tx delete admin" on public.transactions
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') and user_id = auth.uid());

drop trigger if exists transactions_updated_at on public.transactions;
create trigger transactions_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();

-- 3. Audit log for admin edits/deletes ---------------------------------------
create table if not exists public.transaction_audit (
  id bigint generated always as identity primary key,
  transaction_id uuid not null,
  user_id uuid not null,
  action text not null check (action in ('update','delete')),
  old_row jsonb,
  new_row jsonb,
  actor uuid default auth.uid(),
  at timestamptz not null default now()
);
alter table public.transaction_audit enable row level security;
drop policy if exists "audit read own" on public.transaction_audit;
create policy "audit read own" on public.transaction_audit
  for select to authenticated using (user_id = auth.uid());
-- No client write policies: rows are written only by the trigger below.

create or replace function public.log_transaction_change()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into public.transaction_audit (transaction_id, user_id, action, old_row)
    values (old.id, old.user_id, 'delete', to_jsonb(old));
    return old;
  else
    insert into public.transaction_audit (transaction_id, user_id, action, old_row, new_row)
    values (old.id, old.user_id, 'update', to_jsonb(old), to_jsonb(new));
    return new;
  end if;
end; $$;
revoke all on function public.log_transaction_change() from public, anon, authenticated;

drop trigger if exists transactions_audit on public.transactions;
create trigger transactions_audit
  after update or delete on public.transactions
  for each row execute function public.log_transaction_change();

-- 4. Unified read model for the "Transaction history" tab ---------------------
-- security_invoker so the caller's RLS on the underlying tables applies.
create or replace view public.v_transaction_history
with (security_invoker = true) as
  select id, user_id, property_id as asset_id, 'expense'::text as type,
         amount, null::text as currency, spent_on as occurred_on,
         category::text as category, notes, 'expenses'::text as source_table, created_at
  from public.expenses
  union all
  select id, user_id, property_id, 'income'::text,
         amount, null::text, received_on,
         source::text, notes, 'income'::text, created_at
  from public.income
  union all
  select id, user_id, asset_id, type,
         amount, currency, occurred_on,
         category, notes, 'transactions'::text, created_at
  from public.transactions;
grant select on public.v_transaction_history to authenticated;
