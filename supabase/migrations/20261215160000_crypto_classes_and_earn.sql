-- Crypto: a simple class for every holding (major / stablecoin / alt / other)
-- and optional Earn details (staking, lending, liquidity, savings).
-- Additive only: no existing data is changed or removed.

alter table public.holdings
  add column if not exists crypto_class text not null default 'other'
  check (crypto_class in ('major','stablecoin','alt','other'));

-- Existing crypto holdings: classify by ticker (user can change it later).
update public.holdings set crypto_class = 'stablecoin'
 where upper(symbol) in ('USDT','USDC','DAI','FDUSD','TUSD','USDE','PYUSD','USDP','BUSD','EURC','USDS','GUSD')
   and crypto_class = 'other';
update public.holdings set crypto_class = 'major'
 where upper(symbol) in ('BTC','ETH') and crypto_class = 'other';

create table if not exists public.earn_positions (
  asset_id uuid primary key references public.assets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'staking' check (kind in ('staking','lending','liquidity','savings')),
  platform text,
  apy_pct numeric(7,3) not null default 0 check (apy_pct >= 0),
  started_on date,
  locked_until date
);
alter table public.earn_positions enable row level security;
drop policy if exists "own earn positions all" on public.earn_positions;
create policy "own earn positions all" on public.earn_positions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
