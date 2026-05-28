ALTER TABLE public.properties
ADD COLUMN IF NOT EXISTS usage_status text;

ALTER TABLE public.properties
DROP CONSTRAINT IF EXISTS properties_usage_status_check;

ALTER TABLE public.properties
ADD CONSTRAINT properties_usage_status_check
CHECK (usage_status IS NULL OR usage_status IN ('rented','vacant','personal','renovating','not_ready'));