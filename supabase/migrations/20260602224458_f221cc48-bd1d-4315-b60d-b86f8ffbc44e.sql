CREATE OR REPLACE FUNCTION public.process_recurring_expenses(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
  next_date DATE;
  iter INT;
BEGIN
  -- Authorization: only the authenticated user can process their own recurring expenses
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
        next_date := next_date + INTERVAL '1 month';
      ELSIF r.frequency = 'quarterly' THEN
        next_date := next_date + INTERVAL '3 months';
      ELSIF r.frequency = 'yearly' THEN
        next_date := next_date + INTERVAL '1 year';
      ELSE
        EXIT;
      END IF;
      EXIT WHEN next_date > CURRENT_DATE;

      INSERT INTO public.expenses (amount, category, spent_on, property_id, user_id, recurring, notes, metadata)
      VALUES (r.amount, r.category, next_date, r.property_id, r.user_id, true, r.notes,
              jsonb_build_object('recurring_expense_id', r.id));

      UPDATE public.recurring_expenses
      SET last_generated_date = next_date
      WHERE id = r.id;
    END LOOP;
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.process_recurring_expenses(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.process_recurring_expenses(uuid) TO authenticated;