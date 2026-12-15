-- Single source of current rent (audit D.2 / K.5): the lease is the contractual rent.
-- Additive: tightens the (empty) leases table, copies tenant lease data into it and
-- keeps it in sync. Nothing is deleted or modified in tenants, income, properties.
-- Idempotent.

create extension if not exists btree_gist;

-- 1. Constraints on leases ------------------------------------------------------
do $$ begin
  alter table public.leases add constraint leases_status_check
    check (status in ('upcoming','active','ended'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.leases add constraint leases_ended_has_end_date
    check (status <> 'ended' or end_date is not null);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.leases add constraint leases_dates_order
    check (end_date is null or end_date >= start_date);
exception when duplicate_object then null; end $$;

-- No two lease periods of one property may overlap (inclusive dates), enforced by the
-- database so concurrent writes cannot bypass it.
do $$ begin
  alter table public.leases add constraint leases_no_overlap
    exclude using gist (
      property_id with =,
      daterange(start_date, coalesce(end_date, 'infinity'::date), '[]') with &&
    );
exception when duplicate_object then null; end $$;

-- At most one active lease per property.
create unique index if not exists leases_one_active_per_property
  on public.leases(property_id) where status = 'active';

-- 2. Keep leases in step with tenants (lease.id = tenant.id) -----------------------
create or replace function public.sync_tenant_to_lease()
returns trigger
language plpgsql security definer set search_path = public as $$
declare cur text;
begin
  if tg_op = 'DELETE' then
    delete from public.leases where id = old.id;
    return old;
  end if;
  if new.property_id is null or new.lease_start is null or new.rent_amount is null then
    delete from public.leases where id = new.id;   -- not enough data for a contract
    return new;
  end if;
  select coalesce(currency, 'USD') into cur from public.properties where id = new.property_id;
  insert into public.leases (id, property_id, tenant_id, user_id, start_date, end_date,
                             rent_amount, currency, status)
  values (new.id, new.property_id, new.id, new.user_id, new.lease_start, new.lease_end,
          new.rent_amount, coalesce(cur, 'USD'),
          case new.status when 'archived' then 'ended' when 'upcoming' then 'upcoming' else 'active' end)
  on conflict (id) do update set
    property_id = excluded.property_id, start_date = excluded.start_date,
    end_date = excluded.end_date, rent_amount = excluded.rent_amount,
    currency = excluded.currency, status = excluded.status;
  return new;
end; $$;
revoke all on function public.sync_tenant_to_lease() from public, anon, authenticated;

drop trigger if exists tenants_sync_lease on public.tenants;
create trigger tenants_sync_lease
  after insert or update or delete on public.tenants
  for each row execute function public.sync_tenant_to_lease();

-- 3. Backfill from tenants (copy only) ---------------------------------------------
insert into public.leases (id, property_id, tenant_id, user_id, start_date, end_date,
                           rent_amount, currency, status)
select t.id, t.property_id, t.id, t.user_id, t.lease_start, t.lease_end, t.rent_amount,
       coalesce(p.currency, 'USD'),
       case t.status when 'archived' then 'ended' when 'upcoming' then 'upcoming' else 'active' end
from public.tenants t
left join public.properties p on p.id = t.property_id
where t.property_id is not null and t.lease_start is not null and t.rent_amount is not null
on conflict (id) do nothing;

-- 4. One definition of "current rent" (contract) vs market estimate ----------------
create or replace view public.v_current_rent with (security_invoker = true) as
select p.id as property_id, p.user_id,
       l.id as lease_id, l.tenant_id, l.rent_amount as current_rent,
       l.currency as rent_currency, l.start_date as lease_start, l.end_date as lease_end,
       p.estimated_monthly_rent as market_rent
from public.properties p
left join lateral (
  select * from public.leases x
  where x.property_id = p.id and x.status <> 'upcoming'
    and x.start_date <= current_date
    and (x.end_date is null or x.end_date >= current_date)
  order by x.start_date desc
  limit 1
) l on true;
grant select on public.v_current_rent to authenticated;
