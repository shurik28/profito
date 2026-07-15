-- Create tax_categories for Iceland Skatturinn compliance
CREATE TABLE IF NOT EXISTS public.tax_categories (
  id uuid primary key default gen_random_uuid(),
  name_key text not null unique,
  default_name text not null,
  description text,
  is_deductible boolean not null default true,
  created_at timestamptz not null default now()
);

-- Seed basic Skatturinn categories
INSERT INTO public.tax_categories (name_key, default_name, is_deductible) VALUES
  ('tax.category.maintenance', 'Maintenance / Repairs (Viðhald)', true),
  ('tax.category.property_tax', 'Property Tax (Fasteignagjöld)', true),
  ('tax.category.insurance', 'Insurance (Tryggingar)', true),
  ('tax.category.utilities', 'Utilities (Rafmagn, Hiti)', true),
  ('tax.category.management', 'Management Fees (Umsýslukostnaður)', true),
  ('tax.category.capital_improvement', 'Capital Improvement (Stofnkostnaður)', false),
  ('tax.category.other', 'Other (Annað)', false)
ON CONFLICT (name_key) DO NOTHING;

-- Add Icelandic specific fields to properties (using IF NOT EXISTS to be safe)
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS property_type text default 'apartment',
  ADD COLUMN IF NOT EXISTS area numeric(10,2),
  ADD COLUMN IF NOT EXISTS build_year integer,
  ADD COLUMN IF NOT EXISTS epc_rating text,
  ADD COLUMN IF NOT EXISTS currency text not null default 'ISK';

-- Link expenses to tax_categories
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS tax_category_id uuid references public.tax_categories(id) on delete set null;

-- Set up RLS for tax_categories (read-only for all authenticated users)
ALTER TABLE public.tax_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tax categories public read" ON public.tax_categories FOR SELECT USING (true);
