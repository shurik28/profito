-- Add inflation_rate column to country_inflation table
ALTER TABLE public.country_inflation 
ADD COLUMN inflation_rate NUMERIC(10, 4) NOT NULL DEFAULT 0;

-- Optional: If the 'value' column was intended to be the inflation_rate, 
-- we can copy the data over if needed, but for now we'll just add the missing column.
-- We could also rename 'value' to 'inflation_rate' if 'value' is not used.
-- Let's check if 'value' is used anywhere... based on types it seems 'inflation_rate' is expected.
