-- Add property_id to tenants table
ALTER TABLE public.tenants
  ADD COLUMN property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS tenants_property_id_idx ON public.tenants(property_id);
