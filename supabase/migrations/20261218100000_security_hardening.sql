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
-- The secret is generated inside the database (Vault) and never leaves it.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret', 'Shared secret for scheduled edge functions')
where not exists (select 1 from vault.secrets where name = 'cron_secret');

create or replace function public.check_cron_secret(_secret text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'cron_secret' and decrypted_secret = _secret);
$$;
revoke all on function public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text) to service_role;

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
