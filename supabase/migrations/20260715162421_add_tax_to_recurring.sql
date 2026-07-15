-- Link recurring_expenses to tax_categories
ALTER TABLE public.recurring_expenses
  ADD COLUMN IF NOT EXISTS tax_category_id uuid references public.tax_categories(id) on delete set null;

-- Update the RPC function to pass tax_category_id down to expenses
CREATE OR REPLACE FUNCTION process_recurring_expenses(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  re RECORD;
  next_date DATE;
BEGIN
  FOR re IN SELECT * FROM recurring_expenses WHERE status = 'active' AND user_id = p_user_id
  LOOP
    next_date := re.last_generated_date;
    LOOP
      IF re.frequency = 'monthly' THEN
        next_date := next_date + INTERVAL '1 month';
      ELSIF re.frequency = 'quarterly' THEN
        next_date := next_date + INTERVAL '3 months';
      ELSIF re.frequency = 'yearly' THEN
        next_date := next_date + INTERVAL '1 year';
      END IF;

      EXIT WHEN next_date > CURRENT_DATE;

      INSERT INTO expenses (user_id, property_id, amount, category, spent_on, recurring, metadata, notes, tax_category_id)
      VALUES (re.user_id, re.property_id, re.amount, re.category, next_date, true, jsonb_build_object('recurring_expense_id', re.id), re.notes, re.tax_category_id);

      UPDATE recurring_expenses SET last_generated_date = next_date WHERE id = re.id;
    END LOOP;
  END LOOP;
END;
$$;
