// Inflation data service — read-only access to country_inflation table.
// IMPORTANT: Inflation data is for analytics context ONLY.
//   - Use ONLY for Real Return calculations (Real Capital Growth, Real Total Return)
//   - NEVER use to adjust property values, estimated values, or portfolio valuations
//   - Property market values and inflation are separate economic indicators

import { supabase } from "@/integrations/supabase/client";

export type InflationRecord = {
  country_code: string;
  country_name: string;
  year: number;
  month: number;
  inflation_rate: number; // e.g. 4.2 means 4.2%
  source: string;
  updated_at: string;
};

/**
 * Get the latest available inflation rate for a country code.
 * Falls back to the most recent available record if the current month is not yet published.
 * Returns null if no data is available for this country.
 */
export async function getInflationRate(
  countryCode: string | null | undefined,
): Promise<InflationRecord | null> {
  if (!countryCode) return null;

  const { data, error } = await supabase
    .from("country_inflation")
    .select("country_code, country_name, year, month, inflation_rate, source, updated_at")
    .eq("country_code", countryCode.toUpperCase())
    .order("year", { ascending: false })
    .order("month", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return data as InflationRecord;
}

/**
 * Get the latest available inflation rates for multiple country codes.
 * Returns a map of country_code → InflationRecord for countries that have data.
 */
export async function getInflationRates(
  countryCodes: string[],
): Promise<Record<string, InflationRecord>> {
  const unique = [...new Set(countryCodes.map((c) => c.toUpperCase()).filter(Boolean))];
  if (unique.length === 0) return {};

  // Fetch the latest record per country using a window function approach:
  // Get the most recent row for each country_code in one query
  const { data, error } = await supabase
    .from("country_inflation")
    .select("country_code, country_name, year, month, inflation_rate, source, updated_at")
    .in("country_code", unique)
    .order("year", { ascending: false })
    .order("month", { ascending: false });

  if (error || !data) return {};

  // Deduplicate — keep the first (latest) record per country_code
  const result: Record<string, InflationRecord> = {};
  for (const row of data) {
    if (!result[row.country_code]) {
      result[row.country_code] = row as InflationRecord;
    }
  }
  return result;
}

/** Format month number (1-12) as abbreviated month name */
export function inflationMonthLabel(month: number, year: number): string {
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString(undefined, { month: "short", year: "numeric" });
}
