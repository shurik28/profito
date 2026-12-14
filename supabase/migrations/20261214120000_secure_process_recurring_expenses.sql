-- Security fix for process_recurring_expenses (audit finding E3 / L.3).
-- Production state observed: SECURITY DEFINER, accepts any p_user_id, no fixed
-- search_path, executable by anon, does not copy expense_type.
-- This migration is idempotent and does not delete or modify existing data.

-- expense_type already exists in production (text, default 'operating').
-- IF NOT EXISTS keeps this safe for fresh environments and for production.
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS expense_type text NOT NULL DEFAULT 'operating';
ALTER TABLE public.recurring_expenses
  ADD COLUMN IF NOT EXISTS expense_type text NOT NULL DEFAULT 'operating';

CREATE OR REPLACE FUNCTION public.process_recurring_expenses(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
  next_date date;
  iter int;
BEGIN
  -- Only the authenticated owner may process their own recurring expenses.
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  FOR r IN
    SELECT * FROM public.recurring_expenses
    WHERE user_id = p_user_id AND status = 'active'
  LOOP
    next_date := r.last_generated_date;
    iter := 0;
    LOOP
      iter := iter + 1;
      EXIT WHEN iter > 1000;
      IF r.frequency = 'monthly' THEN
        next_date := (next_date + INTERVAL '1 month')::date;
      ELSIF r.frequency = 'quarterly' THEN
        next_date := (next_date + INTERVAL '3 months')::date;
      ELSIF r.frequency = 'yearly' THEN
        next_date := (next_date + INTERVAL '1 year')::date;
      ELSE
        EXIT;
      END IF;
      EXIT WHEN next_date > CURRENT_DATE;

      INSERT INTO public.expenses
        (amount, category, spent_on, property_id, user_id, recurring, notes, metadata, tax_category_id, expense_type)
      VALUES
        (r.amount, r.category, next_date, r.property_id, r.user_id, true, r.notes,
         jsonb_build_object('recurring_expense_id', r.id), r.tax_category_id, r.expense_type);

      UPDATE public.recurring_expenses
      SET last_generated_date = next_date
      WHERE id = r.id;
    END LOOP;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.process_recurring_expenses(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.process_recurring_expenses(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.process_recurring_expenses(uuid) TO authenticated, service_role;
