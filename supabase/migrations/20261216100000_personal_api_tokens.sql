-- Personal API tokens + investment trade API (used by the `investments-api` Edge Function).
-- Lets an outside assistant record buys, sells and price updates for stocks, ETFs, bonds and
-- crypto on behalf of one user, without ever seeing a password or a service key.
-- Additive only: new table, new index, new functions. No existing data is changed.

create extension if not exists pgcrypto with schema extensions;

-- 1. Tokens -------------------------------------------------------------------
-- Only a SHA-256 hash is stored. The plain token is shown to the user once.
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Claude',
  token_prefix text not null,
  token_hash text not null unique,
  scopes text[] not null default array['investments:write'],
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists api_tokens_user_idx on public.api_tokens(user_id);
alter table public.api_tokens enable row level security;

drop policy if exists "read own api tokens" on public.api_tokens;
create policy "read own api tokens" on public.api_tokens
  for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies: tokens are created and revoked only through the
-- functions below. The hash column is not readable by clients.
revoke select on public.api_tokens from anon, authenticated;
grant select (id, user_id, name, token_prefix, scopes, last_used_at, revoked_at, created_at)
  on public.api_tokens to authenticated;

create or replace function public.create_api_token(_name text default 'Claude')
returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_user uuid := auth.uid();
  v_token text;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if (select count(*) from public.api_tokens where user_id = v_user and revoked_at is null) >= 5 then
    raise exception 'Too many active tokens. Revoke one first.';
  end if;
  v_token := 'pft_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.api_tokens (user_id, name, token_prefix, token_hash)
  values (
    v_user,
    coalesce(nullif(trim(_name), ''), 'Claude'),
    left(v_token, 10),
    encode(extensions.digest(v_token, 'sha256'), 'hex')
  );
  return v_token;
end; $$;
revoke all on function public.create_api_token(text) from public, anon;
grant execute on function public.create_api_token(text) to authenticated;

create or replace function public.revoke_api_token(_id uuid)
returns void
language sql volatile security definer set search_path = public as $$
  update public.api_tokens set revoked_at = now()
  where id = _id and user_id = auth.uid() and revoked_at is null;
$$;
revoke all on function public.revoke_api_token(uuid) from public, anon;
grant execute on function public.revoke_api_token(uuid) to authenticated;

-- 2. Idempotency for API-recorded transactions ----------------------------------
-- The caller may send its own uuid; the same uuid is never recorded twice.
create unique index if not exists transactions_api_ref_uidx
  on public.transactions(user_id, ref_id)
  where ref_table = 'api_import' and ref_id is not null;

-- 3. Trade: buy or sell one holding, atomically ------------------------------------
-- A holding is matched by symbol + custodian (exchange/bank). A buy of an unknown pair
-- creates the asset; a sell reduces quantity and keeps the average price.
-- Called only by the Edge Function with the service role, after it checked the token.
create or replace function public.api_record_trade(
  _user_id uuid,
  _side text,
  _symbol text,
  _quantity numeric,
  _price numeric,
  _currency text default 'USD',
  _fee numeric default 0,
  _occurred_on date default current_date,
  _custodian text default null,
  _type_key text default null,
  _name text default null,
  _crypto_class text default null,
  _notes text default null,
  _ref uuid default null
)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_sym text := upper(trim(_symbol));
  v_cust text := nullif(trim(coalesce(_custodian, '')), '');
  v_cur text := upper(coalesce(nullif(trim(_currency), ''), 'USD'));
  v_fee numeric := coalesce(_fee, 0);
  v_date date := coalesce(_occurred_on, current_date);
  v_asset uuid;
  v_qty numeric;
  v_avg numeric;
  v_asset_cur text;
  v_new_qty numeric;
  v_amount numeric;
  v_realized numeric;
  v_earn numeric;
  v_tx uuid;
  v_created boolean := false;
begin
  if _side not in ('buy', 'sell') then raise exception 'side must be buy or sell'; end if;
  if v_sym is null or v_sym = '' then raise exception 'symbol is required'; end if;
  if _quantity is null or _quantity <= 0 then raise exception 'quantity must be greater than 0'; end if;
  if _price is null or _price < 0 then raise exception 'price must be 0 or more'; end if;
  if v_fee < 0 then raise exception 'fee must be 0 or more'; end if;

  if _ref is not null then
    select id into v_tx from public.transactions
    where user_id = _user_id and ref_table = 'api_import' and ref_id = _ref;
    if found then
      return jsonb_build_object('status', 'duplicate', 'transaction_id', v_tx);
    end if;
  end if;

  select a.id, h.quantity, h.avg_price, a.currency
    into v_asset, v_qty, v_avg, v_asset_cur
  from public.holdings h
  join public.assets a on a.id = h.asset_id
  where h.user_id = _user_id
    and upper(h.symbol) = v_sym
    and lower(coalesce(h.custodian, '')) = lower(coalesce(v_cust, ''))
    and a.status <> 'archived'
  order by a.created_at desc
  limit 1
  for update of h;

  if v_asset is not null and v_asset_cur <> v_cur then
    raise exception 'currency mismatch: % at % is held in %', v_sym, coalesce(v_cust, '-'), v_asset_cur;
  end if;

  if _side = 'buy' then
    v_amount := round(_quantity * _price + v_fee, 2);
    if v_asset is null then
      if coalesce(_type_key, '') not in ('stock', 'etf', 'bond', 'crypto') then
        raise exception 'type must be stock, etf, bond or crypto for a new holding';
      end if;
      insert into public.assets (user_id, type_key, name, currency, acquired_on, cost_basis)
      values (_user_id, _type_key, coalesce(nullif(trim(_name), ''), v_sym), v_cur, v_date, v_amount)
      returning id into v_asset;
      insert into public.holdings (asset_id, user_id, symbol, quantity, avg_price, price_currency,
                                   custodian, category)
      values (v_asset, _user_id, v_sym, _quantity, _price, v_cur, v_cust,
              case when _type_key = 'crypto' then coalesce(_crypto_class, 'altcoin') else 'altcoin' end);
      v_new_qty := _quantity;
      v_created := true;
    else
      v_new_qty := v_qty + _quantity;
      update public.holdings
        set quantity = v_new_qty,
            avg_price = round((v_qty * coalesce(v_avg, _price) + _quantity * _price) / v_new_qty, 8)
        where asset_id = v_asset;
      update public.assets
        set cost_basis = coalesce(cost_basis, 0) + v_amount, status = 'active'
        where id = v_asset;
    end if;
  else
    if v_asset is null then
      raise exception 'no holding % at % to sell', v_sym, coalesce(v_cust, '-');
    end if;
    if _quantity > v_qty then
      raise exception 'cannot sell % %: only % held', _quantity, v_sym, v_qty;
    end if;
    v_new_qty := v_qty - _quantity;
    select coalesce(sum(quantity), 0) into v_earn
      from public.earn_positions where asset_id = v_asset and status = 'active';
    if v_earn > v_new_qty then
      raise exception 'close or reduce the Earn position of % first', v_sym;
    end if;
    v_amount := round(_quantity * _price - v_fee, 2);
    v_realized := round(_quantity * (_price - coalesce(v_avg, _price)) - v_fee, 2);
    update public.holdings set quantity = v_new_qty where asset_id = v_asset;
    update public.assets
      set cost_basis = case when v_qty > 0 then round(coalesce(cost_basis, 0) * v_new_qty / v_qty, 2) end,
          status = case when v_new_qty = 0 then 'sold' else 'active' end
      where id = v_asset;
  end if;

  insert into public.asset_valuations (asset_id, user_id, value, currency, as_of, source, note)
  values (v_asset, _user_id, round(v_new_qty * _price, 2), v_cur, v_date, 'actual', 'trade price (API)');

  insert into public.transactions (user_id, asset_id, type, amount, currency, occurred_on,
                                   category, notes, source, ref_table, ref_id, created_by)
  values (_user_id, v_asset, case when _side = 'buy' then 'invest_buy' else 'invest_sell' end,
          v_amount, v_cur, v_date, v_sym, nullif(trim(coalesce(_notes, '')), ''), 'imported',
          'api_import', _ref, _user_id)
  returning id into v_tx;

  return jsonb_build_object(
    'status', 'ok',
    'transaction_id', v_tx,
    'asset_id', v_asset,
    'created_asset', v_created,
    'symbol', v_sym,
    'custodian', v_cust,
    'quantity', v_new_qty,
    'amount', v_amount,
    'currency', v_cur,
    'realized_profit', v_realized
  );
end; $$;
revoke all on function public.api_record_trade(uuid, text, text, numeric, numeric, text, numeric,
  date, text, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.api_record_trade(uuid, text, text, numeric, numeric, text, numeric,
  date, text, text, text, text, text, uuid) to service_role;

-- 4. Price update without a trade ---------------------------------------------------
create or replace function public.api_record_price(
  _user_id uuid,
  _symbol text,
  _price numeric,
  _custodian text default null,
  _as_of date default current_date
)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_sym text := upper(trim(_symbol));
  v_cust text := nullif(trim(coalesce(_custodian, '')), '');
  v_asset uuid;
  v_qty numeric;
  v_cur text;
  v_value numeric;
begin
  if _price is null or _price < 0 then raise exception 'price must be 0 or more'; end if;
  select a.id, h.quantity, a.currency into v_asset, v_qty, v_cur
  from public.holdings h
  join public.assets a on a.id = h.asset_id
  where h.user_id = _user_id and upper(h.symbol) = v_sym
    and lower(coalesce(h.custodian, '')) = lower(coalesce(v_cust, ''))
    and a.status = 'active'
  order by a.created_at desc
  limit 1;
  if v_asset is null then
    raise exception 'no active holding % at %', v_sym, coalesce(v_cust, '-');
  end if;
  v_value := round(v_qty * _price, 2);
  insert into public.asset_valuations (asset_id, user_id, value, currency, as_of, source, note)
  values (v_asset, _user_id, v_value, v_cur, coalesce(_as_of, current_date), 'market_estimated',
          'price update (API)');
  return jsonb_build_object('status', 'ok', 'asset_id', v_asset, 'symbol', v_sym,
                            'quantity', v_qty, 'value', v_value, 'currency', v_cur);
end; $$;
revoke all on function public.api_record_price(uuid, text, numeric, text, date)
  from public, anon, authenticated;
grant execute on function public.api_record_price(uuid, text, numeric, text, date) to service_role;

-- 5. Read: current stock/ETF/bond/crypto holdings ------------------------------------
create or replace function public.api_list_holdings(_user_id uuid)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(row_to_json(x) order by x.type_key, x.symbol), '[]'::jsonb)
  from (
    select a.id as asset_id, a.type_key, a.name, a.status, a.currency, a.cost_basis,
           h.symbol, h.quantity, h.avg_price, h.custodian, h.category,
           v.value, v.as_of as value_as_of
    from public.holdings h
    join public.assets a on a.id = h.asset_id
    left join public.v_asset_value v on v.asset_id = a.id
    where h.user_id = _user_id and a.status <> 'archived'
  ) x;
$$;
revoke all on function public.api_list_holdings(uuid) from public, anon, authenticated;
grant execute on function public.api_list_holdings(uuid) to service_role;
