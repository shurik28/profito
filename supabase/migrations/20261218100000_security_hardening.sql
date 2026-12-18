-- Security hardening (docs/SECURITY_AND_SHARING.md: S1, S5, S6).
-- Additive/restrictive only. No user data is changed.
-- NOT applied automatically: review, then apply to production.

-- S5. has_role: a user may only ask about their own roles (policies keep working: they pass auth.uid()).
create or replace function public.has_role(_user uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user and role = _role
      and (_user = auth.uid() or auth.role() = 'service_role')
  );
$$;

-- S6. Views are for signed-in users only.
revoke select on public.v_asset_value, public.v_portfolio_by_group,
  public.v_liabilities_summary, public.v_current_rent, public.v_transaction_history from anon;

-- S1. The daily price job now authenticates to the edge function with a shared secret.
-- Before applying: create the secret once in Supabase Vault:
--   select vault.create_secret('<long random string>', 'cron_secret');
-- and set the same value as the CRON_SECRET secret of the Edge Functions
-- `update-crypto-prices` and `fetch-inflation`.
select cron.unschedule('update-crypto-prices-daily')
where exists (select 1 from cron.job where jobname = 'update-crypto-prices-daily');

select cron.schedule(
  'update-crypto-prices-daily',
  '15 6 * * *',
  $$select net.http_post(
      url := 'https://qllzhvbakwiuhrywsimk.supabase.co/functions/v1/update-crypto-prices',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
      ),
      body := '{}'::jsonb
  );$$
);
