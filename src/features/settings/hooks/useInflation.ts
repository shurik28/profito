// React Query hooks for inflation data.
// Inflation is used ONLY for Real Return analytics context.
// Never for property or portfolio value calculations.

import { useQuery } from "@tanstack/react-query";
import {
  getInflationRate,
  getInflationRates,
  type InflationRecord,
} from "@/features/settings/services/inflation";

/**
 * Hook for a single country's latest inflation record.
 * Stale time: 24 hours (inflation data changes monthly at most).
 */
export function useInflation(countryCode: string | null | undefined) {
  return useQuery<InflationRecord | null>({
    queryKey: ["inflation", countryCode?.toUpperCase() ?? null],
    queryFn: () => getInflationRate(countryCode),
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
    enabled: Boolean(countryCode),
    retry: 1,
  });
}

/**
 * Hook for multiple countries' latest inflation records.
 * Returns a map of country_code → InflationRecord.
 */
export function useInflationMap(countryCodes: (string | null | undefined)[]) {
  const unique = [...new Set(countryCodes.filter((c): c is string => Boolean(c)))];

  return useQuery<Record<string, InflationRecord>>({
    queryKey: ["inflation-map", ...unique.sort()],
    queryFn: () => getInflationRates(unique),
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
    enabled: unique.length > 0,
    retry: 1,
  });
}
