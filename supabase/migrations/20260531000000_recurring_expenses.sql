ALTER TYPE expense_frequency ADD VALUE IF NOT EXISTS 'quarterly';

CREATE TABLE recurring_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  category expense_category NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('monthly', 'quarterly', 'yearly')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  start_date DATE NOT NULL,
  last_generated_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE recurring_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own recurring expenses"
ON recurring_expenses FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own recurring expenses"
ON recurring_expenses FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own recurring expenses"
ON recurring_expenses FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own recurring expenses"
ON recurring_expenses FOR DELETE TO authenticated
USING (auth.uid() = user_id);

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

      INSERT INTO expenses (user_id, property_id, amount, category, spent_on, recurring, metadata, notes)
      VALUES (re.user_id, re.property_id, re.amount, re.category, next_date, true, jsonb_build_object('recurring_expense_id', re.id), re.notes);

      UPDATE recurring_expenses SET last_generated_date = next_date WHERE id = re.id;
    END LOOP;
  END LOOP;
END;
$$;
