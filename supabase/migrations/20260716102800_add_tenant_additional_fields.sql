ALTER TABLE tenants 
ADD COLUMN security_deposit NUMERIC,
ADD COLUMN payment_date INTEGER,
ADD COLUMN payment_method TEXT,
ADD COLUMN other_payments TEXT;
