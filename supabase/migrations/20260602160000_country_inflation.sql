-- ============================================================
-- country_inflation
-- Stores official monthly inflation rates by country code.
-- Written by Edge Function (service_role). Read by all users.
-- IMPORTANT: This data is for analytics context ONLY.
--            It must NEVER be used to modify property values,
--            estimated values, portfolio values, or capital growth.
--            Inflation only provides context for Real Return calculations.
-- ============================================================

CREATE TABLE public.country_inflation (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code      TEXT        NOT NULL,       -- ISO 3166-1 alpha-2 (e.g. 'IS', 'UA', 'DE')
  country_name      TEXT        NOT NULL,
  year              SMALLINT    NOT NULL,        -- e.g. 2026
  month             SMALLINT    NOT NULL,        -- 1-12
  inflation_rate    NUMERIC(6,3) NOT NULL,       -- e.g. 4.200 means 4.2%
  source            TEXT        NOT NULL,        -- 'eurostat' | 'statistics_iceland' | 'oecd' | 'world_bank' | 'manual'
  is_manual_override BOOLEAN    NOT NULL DEFAULT FALSE, -- supports future admin correction without a UI
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT country_inflation_month_range CHECK (month BETWEEN 1 AND 12),
  CONSTRAINT country_inflation_year_range  CHECK (year  BETWEEN 1990 AND 2100),
  CONSTRAINT country_inflation_unique      UNIQUE (country_code, year, month)
);

-- Fast per-country lookup (latest record first)
CREATE INDEX country_inflation_lookup_idx
  ON public.country_inflation (country_code, year DESC, month DESC);

-- General search index
CREATE INDEX country_inflation_country_code_idx
  ON public.country_inflation (country_code);

-- ============================================================
-- RLS: Everyone can read inflation data (it is public information).
-- Only service_role (Edge Function) may write. No client-side writes.
-- ============================================================
ALTER TABLE public.country_inflation ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read
CREATE POLICY "inflation read authenticated"
  ON public.country_inflation
  FOR SELECT
  TO authenticated
  USING (true);

-- Anon users can read (inflation is public data, no sensitivity)
CREATE POLICY "inflation read anon"
  ON public.country_inflation
  FOR SELECT
  TO anon
  USING (true);

-- No INSERT / UPDATE / DELETE policies for client roles.
-- The Edge Function uses service_role which bypasses RLS.

-- ============================================================
-- Grant SELECT to the API roles
-- ============================================================
GRANT SELECT ON public.country_inflation TO authenticated, anon;
