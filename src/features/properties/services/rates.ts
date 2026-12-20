import { supabase } from "@/shared/supabase/client";

/**
 * Exchange rates. Rates are fetched once a day by a scheduled job and stored in `fx_rates`
 * (base USD), so the app reads one small table instead of calling an outside service on every
 * visit. If the table is empty or lacks a currency, a live lookup is the fallback.
 */

const TTL_MS = 6 * 60 * 60 * 1000;
let cache: { at: number; rates: Record<string, number> } | null = null;
let inflight: Promise<Record<string, number>> | null = null;

// The table is not in the generated Supabase types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

async function loadStoredRates(): Promise<Record<string, number>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rates;
  inflight ??= (async () => {
    try {
      const { data, error } = await db.from("fx_rates").select("currency,rate");
      if (error) return {};
      const rates: Record<string, number> = { USD: 1 };
      for (const r of (data ?? []) as Array<{ currency: string; rate: number }>) {
        rates[r.currency] = Number(r.rate);
      }
      if (Object.keys(rates).length > 1) cache = { at: Date.now(), rates };
      return rates;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Rate for converting one unit of `from` into `to`, from the stored daily rates. */
export function crossRate(rates: Record<string, number>, from: string, to: string): number | null {
  const a = rates[from.toUpperCase()];
  const b = rates[to.toUpperCase()];
  return typeof a === "number" && typeof b === "number" && a > 0 ? b / a : null;
}

export async function getExchangeRate(from: string, to: string): Promise<number> {
  const cleanFrom = from.toUpperCase();
  const cleanTo = to.toUpperCase();
  if (cleanFrom === cleanTo) return 1;

  const stored = crossRate(await loadStoredRates(), cleanFrom, cleanTo);
  if (stored != null) return stored;

  const res = await fetch(`https://open.er-api.com/v6/latest/${cleanFrom}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch exchange rates: ${res.statusText}`);
  }
  const data = await res.json();
  if (data.result !== "success") {
    throw new Error(`Failed to fetch exchange rates for ${cleanFrom}`);
  }
  const rate = data.rates[cleanTo];
  if (typeof rate !== "number") {
    throw new Error(`Unsupported currency conversion: ${cleanFrom} to ${cleanTo}`);
  }
  return rate;
}
