-- Create function to update timestamps if it doesn't exist
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create a table for historical inflation data
CREATE TABLE public.country_inflation (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  country_code TEXT NOT NULL,
  country_name TEXT NOT NULL,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  value NUMERIC(10, 4) NOT NULL,
  source TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(country_code, year, month)
);

-- Use GRANT to set permissions for different roles.
-- Inflation data is public-read.
GRANT SELECT ON public.country_inflation TO anon, authenticated;
GRANT ALL ON public.country_inflation TO service_role;

-- Enable Row Level Security
ALTER TABLE public.country_inflation ENABLE ROW LEVEL SECURITY;

-- Create policies for access
CREATE POLICY "Inflation data is viewable by everyone"
ON public.country_inflation
FOR SELECT
USING (true);

-- Create indexes for performance
CREATE INDEX idx_country_inflation_lookup ON public.country_inflation (country_code, year, month);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_country_inflation_updated_at
BEFORE UPDATE ON public.country_inflation
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();