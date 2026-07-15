-- 1. Create tenants table
CREATE TABLE IF NOT EXISTS public.tenants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  documents jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
CREATE INDEX IF NOT EXISTS tenants_user_id_idx ON public.tenants(user_id);

-- 2. Create leases table
CREATE TABLE IF NOT EXISTS public.leases (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  start_date date not null,
  end_date date,
  rent_amount numeric(14,2) not null,
  currency text not null default 'USD',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
CREATE INDEX IF NOT EXISTS leases_property_id_idx ON public.leases(property_id);
CREATE INDEX IF NOT EXISTS leases_tenant_id_idx ON public.leases(tenant_id);
CREATE INDEX IF NOT EXISTS leases_user_id_idx ON public.leases(user_id);

-- 3. Add bedrooms and documents to properties table
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS bedrooms integer,
  ADD COLUMN IF NOT EXISTS documents jsonb not null default '[]'::jsonb;

-- 4. Enable RLS and setup policies
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tenants all" ON public.tenants FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.leases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own leases all" ON public.leases FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 5. Setup Storage Bucket for documents
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "own documents insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'documents' AND auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "own documents select" ON storage.objects
  FOR SELECT USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "own documents update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "own documents delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);
