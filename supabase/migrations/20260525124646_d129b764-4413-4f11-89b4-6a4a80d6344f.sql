
-- Enums
create type public.expense_category as enum ('utilities','repairs','insurance','taxes','mortgage','furniture','maintenance','other');
create type public.expense_frequency as enum ('monthly','yearly');
create type public.income_source as enum ('rent','other');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  currency text not null default 'USD',
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Properties
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  address text,
  photo_url text,
  purchase_price numeric(14,2) not null default 0,
  renovation_cost numeric(14,2) not null default 0,
  current_value numeric(14,2),
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index properties_user_id_idx on public.properties(user_id);

-- Mortgages
create table public.mortgages (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  principal numeric(14,2) not null default 0,
  interest_rate numeric(6,3) not null default 0,
  term_months integer not null default 0,
  monthly_payment numeric(14,2) not null default 0,
  start_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index mortgages_property_id_idx on public.mortgages(property_id);
create index mortgages_user_id_idx on public.mortgages(user_id);

-- Income
create table public.income (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(14,2) not null,
  received_on date not null default current_date,
  source public.income_source not null default 'rent',
  notes text,
  created_at timestamptz not null default now()
);
create index income_user_id_idx on public.income(user_id);
create index income_property_id_idx on public.income(property_id);
create index income_received_on_idx on public.income(received_on);

-- Expenses
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(14,2) not null,
  category public.expense_category not null default 'other',
  spent_on date not null default current_date,
  recurring boolean not null default false,
  frequency public.expense_frequency,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index expenses_user_id_idx on public.expenses(user_id);
create index expenses_property_id_idx on public.expenses(property_id);
create index expenses_spent_on_idx on public.expenses(spent_on);
create index expenses_category_idx on public.expenses(category);

-- Updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger properties_updated_at before update on public.properties
for each row execute function public.set_updated_at();
create trigger mortgages_updated_at before update on public.mortgages
for each row execute function public.set_updated_at();

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))
  on conflict (id) do nothing;
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.mortgages enable row level security;
alter table public.income enable row level security;
alter table public.expenses enable row level security;

create policy "own profile select" on public.profiles for select using (auth.uid() = id);
create policy "own profile insert" on public.profiles for insert with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id);

create policy "own properties all" on public.properties for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own mortgages all" on public.mortgages for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own income all" on public.income for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own expenses all" on public.expenses for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Storage bucket for property photos
insert into storage.buckets (id, name, public) values ('property-photos','property-photos', true)
on conflict (id) do nothing;

create policy "property photos public read" on storage.objects
  for select using (bucket_id = 'property-photos');

create policy "property photos auth upload" on storage.objects
  for insert with check (bucket_id = 'property-photos' and auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text);

create policy "property photos auth update" on storage.objects
  for update using (bucket_id = 'property-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "property photos auth delete" on storage.objects
  for delete using (bucket_id = 'property-photos' and (storage.foldername(name))[1] = auth.uid()::text);
