-- Restore "Furniture & Appliances" as a selectable expense category.
INSERT INTO public.tax_categories (name_key, default_name, is_deductible) VALUES
  ('tax.category.furniture', 'Furniture & Appliances', false)
ON CONFLICT (name_key) DO NOTHING;
