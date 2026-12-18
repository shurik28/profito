-- Needs the cron secret from the security hardening migration (vault + check_cron_secret).
-- Daily exchange rates (base USD). The Edge Function `update-fx-rates` fills this table once a
-- day; the app reads it instead of calling an outside service. Additive: one table, one job.
create table if not exists public.fx_rates (
  currency text primary key check (currency ~ '^[A-Z]{3}$'),
  rate numeric not null check (rate > 0),   -- units of this currency per 1 USD
  updated_at timestamptz not null default now()
);
alter table public.fx_rates enable row level security;
drop policy if exists "rates readable by signed-in users" on public.fx_rates;
create policy "rates readable by signed-in users" on public.fx_rates
  for select to authenticated using (true);
-- No write policies: only the Edge Function (service role) writes.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.unschedule('update-fx-rates-daily')
where exists (select 1 from cron.job where jobname = 'update-fx-rates-daily');

select cron.schedule(
  'update-fx-rates-daily',
  '30 6 * * *',
  $$select net.http_post(
      url := 'https://qllzhvbakwiuhrywsimk.supabase.co/functions/v1/update-fx-rates',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
      ),
      body := '{}'::jsonb
  );$$
);
