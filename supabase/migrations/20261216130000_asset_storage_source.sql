-- Where an asset is kept: an exchange, a service, a wallet, a bank... Free text.
-- Additive and nullable: no existing data changes, and the app works without it.
alter table public.assets add column if not exists storage_source text;
comment on column public.assets.storage_source is 'Where the asset is held (exchange, service, wallet, bank). Free text.';
