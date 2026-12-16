-- Daily crypto price refresh: pg_cron calls the `update-crypto-prices` Edge Function once a day.
-- Additive: two extensions and one scheduled job. No existing data is changed.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.unschedule('update-crypto-prices-daily')
where exists (select 1 from cron.job where jobname = 'update-crypto-prices-daily');

select cron.schedule(
  'update-crypto-prices-daily',
  '15 6 * * *',
  $$select net.http_post(
      url := 'https://qllzhvbakwiuhrywsimk.supabase.co/functions/v1/update-crypto-prices',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{}'::jsonb
  );$$
);
