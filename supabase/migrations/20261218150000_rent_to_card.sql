-- Rent paid by a tenant lands on a chosen card (a cash asset): every month on the payment day a
-- "rent expected" item appears; one tap on "Received" adds it to the card, converted at the
-- stored daily rate. An optional per-property switch credits it automatically.
-- Additive: two tables and three functions. Requires public.fx_rates (daily rates).

create table if not exists public.rent_settings (
  property_id uuid primary key references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  target_asset_id uuid not null references public.assets(id) on delete cascade,
  auto_credit boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.rent_settings enable row level security;
drop policy if exists "own rent settings" on public.rent_settings;
create policy "own rent settings" on public.rent_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.rent_receivables (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  lease_id uuid not null references public.leases(id) on delete cascade,
  target_asset_id uuid not null references public.assets(id) on delete cascade,
  due_date date not null,
  amount numeric(18,2) not null,
  currency text not null,
  status text not null default 'pending' check (status in ('pending','received','skipped')),
  received_on date,
  credited_amount numeric(18,2),   -- in the card's currency
  credited_currency text,
  fx_rate numeric,                 -- card currency per 1 unit of rent currency
  created_at timestamptz not null default now(),
  unique (lease_id, due_date)
);
create index if not exists rent_receivables_user_status_idx on public.rent_receivables(user_id, status, due_date);
alter table public.rent_receivables enable row level security;
drop policy if exists "read own rent receivables" on public.rent_receivables;
create policy "read own rent receivables" on public.rent_receivables for select to authenticated
  using (user_id = auth.uid());
-- Changes go only through the functions below.

-- Rate: units of `to_cur` per 1 `from_cur`, from the stored USD-based daily rates.
create or replace function public.fx_cross(from_cur text, to_cur text)
returns numeric language sql stable security definer set search_path = public as $$
  select case
    when upper(from_cur) = upper(to_cur) then 1::numeric
    else (select b.rate / a.rate from public.fx_rates a, public.fx_rates b
          where a.currency = upper(from_cur) and b.currency = upper(to_cur))
  end;
$$;
revoke all on function public.fx_cross(text, text) from public, anon;
grant execute on function public.fx_cross(text, text) to authenticated;

-- Adds one receivable to its card and marks it received. Internal: callers check ownership.
create or replace function public._credit_rent(_id uuid, _amount numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.rent_receivables;
  card public.assets;
  cur_value numeric;
  rate numeric;
  credited numeric;
begin
  select * into r from public.rent_receivables where id = _id and status = 'pending' for update;
  if not found then return; end if;
  select * into card from public.assets where id = r.target_asset_id;
  rate := public.fx_cross(r.currency, card.currency);
  if rate is null then
    raise exception 'No exchange rate for % to %', r.currency, card.currency;
  end if;
  credited := round(coalesce(_amount, r.amount) * rate, 2);
  select value into cur_value from public.asset_valuations
    where asset_id = card.id order by as_of desc, created_at desc limit 1;
  insert into public.asset_valuations (asset_id, user_id, value, currency, as_of, source, note)
  values (card.id, r.user_id, coalesce(cur_value, 0) + credited, card.currency, current_date,
          'calculated', 'Rent ' || to_char(r.due_date, 'YYYY-MM-DD'));
  update public.rent_receivables
     set status = 'received', received_on = current_date, credited_amount = credited,
         credited_currency = card.currency, fx_rate = rate
   where id = _id;
end; $$;
revoke all on function public._credit_rent(uuid, numeric) from public, anon, authenticated;

create or replace function public.confirm_rent_received(_id uuid, _amount numeric default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.rent_receivables where id = _id and user_id = auth.uid()) then
    raise exception 'Not found';
  end if;
  perform public._credit_rent(_id, _amount);
end; $$;
revoke all on function public.confirm_rent_received(uuid, numeric) from public, anon;
grant execute on function public.confirm_rent_received(uuid, numeric) to authenticated;

create or replace function public.skip_rent_receivable(_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.rent_receivables set status = 'skipped'
  where id = _id and user_id = auth.uid() and status = 'pending';
$$;
revoke all on function public.skip_rent_receivable(uuid) from public, anon;
grant execute on function public.skip_rent_receivable(uuid) to authenticated;

-- Daily: create the items that came due since the card was chosen (never the past), and
-- credit the ones whose property has automatic crediting on.
create or replace function public.generate_rent_receivables()
returns integer language plpgsql security definer set search_path = public as $$
declare
  s record; l record; d date; n integer := 0; rid uuid;
begin
  for s in select * from public.rent_settings loop
    for l in select * from public.leases
             where property_id = s.property_id and status = 'active' loop
      -- Monthly on the lease's day of month, clamped to the month's last day.
      for d in
        select least(
                 (date_trunc('month', m)::date + (extract(day from l.start_date)::int - 1)),
                 (date_trunc('month', m) + interval '1 month - 1 day')::date)
        from generate_series(date_trunc('month', greatest(l.start_date, s.created_at::date)),
                             date_trunc('month', current_date), interval '1 month') as m
      loop
        continue when d < s.created_at::date or d > current_date or d < l.start_date
                   or (l.end_date is not null and d > l.end_date);
        insert into public.rent_receivables
          (user_id, property_id, lease_id, target_asset_id, due_date, amount, currency)
        values (s.user_id, s.property_id, l.id, s.target_asset_id, d, l.rent_amount, l.currency)
        on conflict (lease_id, due_date) do nothing
        returning id into rid;
        if rid is not null then
          n := n + 1;
          if s.auto_credit then perform public._credit_rent(rid); end if;
        end if;
        rid := null;
      end loop;
    end loop;
  end loop;
  return n;
end; $$;
revoke all on function public.generate_rent_receivables() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule('generate-rent-receivables-daily')
where exists (select 1 from cron.job where jobname = 'generate-rent-receivables-daily');
select cron.schedule('generate-rent-receivables-daily', '0 7 * * *',
                     $$select public.generate_rent_receivables();$$);
