-- Add expense_type to expenses
ALTER TABLE public.expenses 
  ADD COLUMN IF NOT EXISTS expense_type text not null default 'operating' 
  CHECK (expense_type IN ('operating', 'capital'));

-- Add expense_type to recurring_expenses
ALTER TABLE public.recurring_expenses 
  ADD COLUMN IF NOT EXISTS expense_type text not null default 'operating' 
  CHECK (expense_type IN ('operating', 'capital'));
