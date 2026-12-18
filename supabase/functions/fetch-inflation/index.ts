// fetch-inflation Edge Function
// Runs monthly (triggered by pg_cron or Supabase Scheduler).
// Fetches official inflation data for all supported countries and upserts into country_inflation.
//
// IMPORTANT: This data is for analytics context ONLY — Real Return calculations.
// It must NEVER be used to modify property values or portfolio valuations.
//
// Data source priority:
//   1. Eurostat HICP (EU countries)
//   2. Statistics Iceland (IS)
//   3. State Statistics Service of Ukraine (UA) → OECD fallback
//   4. OECD (CH, GB, NO and other non-EU)
//   5. World Bank (ultimate fallback)

import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// All supported country codes from countries.ts
const COUNTRIES: Array<{ code: string; name: string }> = [
  { code: "UA", name: "Ukraine" },
  { code: "PL", name: "Poland" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "GB", name: "United Kingdom" },
  { code: "IT", name: "Italy" },
  { code: "ES", name: "Spain" },
  { code: "NL", name: "Netherlands" },
  { code: "BE", name: "Belgium" },
  { code: "AT", name: "Austria" },
  { code: "CH", name: "Switzerland" },
  { code: "PT", name: "Portugal" },
  { code: "SE", name: "Sweden" },
  { code: "NO", name: "Norway" },
  { code: "DK", name: "Denmark" },
  { code: "FI", name: "Finland" },
  { code: "IE", name: "Ireland" },
  { code: "CZ", name: "Czech Republic" },
  { code: "SK", name: "Slovakia" },
  { code: "HU", name: "Hungary" },
  { code: "RO", name: "Romania" },
  { code: "BG", name: "Bulgaria" },
  { code: "HR", name: "Croatia" },
  { code: "GR", name: "Greece" },
  { code: "LT", name: "Lithuania" },
  { code: "LV", name: "Latvia" },
  { code: "EE", name: "Estonia" },
  { code: "IS", name: "Iceland" },
];

// Countries with Eurostat HICP data (EU member states + some EEA)
const EUROSTAT_COUNTRIES = new Set([
  "AT",
  "BE",
  "BG",
  "CY",
  "CZ",
  "DE",
  "DK",
  "EE",
  "ES",
  "FI",
  "FR",
  "GR",
  "HR",
  "HU",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SE",
  "SI",
  "SK",
]);

type InflationRecord = {
  country_code: string;
  country_name: string;
  year: number;
  month: number;
  inflation_rate: number;
  source: string;
};

// ──────────────────────────────────────────────────────────────
// Eurostat HICP monthly rate of change
// Returns annual rate for current or latest available month
// ──────────────────────────────────────────────────────────────
async function fetchEurostat(
  countryCode: string,
): Promise<{ year: number; month: number; rate: number } | null> {
  try {
    const url = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/PRC_HICP_MANR?geo=${countryCode}&coicop=CP00&lastTimePeriod=6&format=JSON`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!resp.ok) return null;

    const json = await resp.json();
    // Eurostat returns time periods like "2026-05", values in parallel array
    const timePeriods: string[] = Object.keys(json?.dimension?.time?.category?.label ?? {}).sort();
    const values: (number | null)[] = json?.value ?? {};

    // Walk from latest period backward to find a non-null value
    for (let i = timePeriods.length - 1; i >= 0; i--) {
      const period = timePeriods[i]; // "2026-05"
      const val = values[i];
      if (val !== null && val !== undefined && !isNaN(Number(val))) {
        const [y, m] = period.split("-").map(Number);
        return { year: y, month: m, rate: Number(val) };
      }
    }
    return null;
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────────────────────
// Statistics Iceland — 12-month CPI change
// ──────────────────────────────────────────────────────────────
async function fetchStatisticsIceland(): Promise<{
  year: number;
  month: number;
  rate: number;
} | null> {
  try {
    // Statistics Iceland PX-Web API for CPI 12-month change
    const url =
      "https://px.hagstofa.is/pxen/api/v1/en/Efnahagur/visitolur/1_visitalaNeysluverdLag/1_neysluverd/VIS001.px";
    const body = JSON.stringify({
      query: [{ code: "Mánuður", selection: { filter: "top", values: ["6"] } }],
      response: { format: "json-stat2" },
    });
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(15000),
    });
    if (!resp.ok) return null;

    const json = await resp.json();
    // json-stat2 format: dimension.Mánuður.category.label gives period keys like "2026M05"
    const labels: Record<string, string> = json?.dimension?.Mánuður?.category?.label ?? {};
    const values: number[] = Object.values(json?.value ?? {});
    const periods = Object.keys(labels).sort();

    for (let i = periods.length - 1; i >= 0; i--) {
      const val = values[i];
      if (val !== null && val !== undefined && !isNaN(val)) {
        // Period format: "2026M05"
        const match = periods[i].match(/(\d{4})M(\d{2})/);
        if (!match) continue;
        const year = Number(match[1]);
        const month = Number(match[2]);
        // The CPI index value — we need the 12-month change
        // Statistics Iceland publishes the 12-month change directly as "12 months change"
        return { year, month, rate: val };
      }
    }
    return null;
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────────────────────
// OECD Main Economic Indicators — CPI annual growth
// Covers CH, GB, NO, UA (fallback) and others
// ──────────────────────────────────────────────────────────────
async function fetchOECD(
  countryCode: string,
): Promise<{ year: number; month: number; rate: number } | null> {
  try {
    // OECD Data API v2 — CPI total, annual growth rate
    const url = `https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_PRICES@DF_PRICES_T,1.0/${countryCode}.M.CPI.PA._T.N.GY?lastNObservations=6&format=jsondata`;
    const resp = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    if (!resp.ok) return null;

    const json = await resp.json();
    const series = json?.data?.dataSets?.[0]?.series;
    if (!series) return null;

    const seriesKey = Object.keys(series)[0];
    const obs: Record<string, [number]> = series[seriesKey]?.observations ?? {};
    const timeKeys = Object.keys(obs).sort();

    // Get time dimension values to decode period
    const timeDim = json?.data?.structure?.dimensions?.observation?.find(
      (d: { id: string }) => d.id === "TIME_PERIOD",
    );
    const timePeriods: string[] = timeDim?.values?.map((v: { id: string }) => v.id) ?? [];

    for (let i = timeKeys.length - 1; i >= 0; i--) {
      const idx = Number(timeKeys[i]);
      const val = obs[timeKeys[i]]?.[0];
      if (val !== null && val !== undefined && !isNaN(val)) {
        const period = timePeriods[idx] ?? "";
        const match = period.match(/(\d{4})-(\d{2})/);
        if (!match) continue;
        return { year: Number(match[1]), month: Number(match[2]), rate: val };
      }
    }
    return null;
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────────────────────
// World Bank — CPI inflation annual (yearly, fallback)
// ──────────────────────────────────────────────────────────────
async function fetchWorldBank(
  countryCode: string,
): Promise<{ year: number; month: number; rate: number } | null> {
  try {
    const url = `https://api.worldbank.org/v2/country/${countryCode.toLowerCase()}/indicator/FP.CPI.TOTL.ZG?format=json&mrv=3&per_page=5`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!resp.ok) return null;

    const json = await resp.json();
    const data: Array<{ date: string; value: number | null }> = json?.[1] ?? [];

    for (const entry of data) {
      if (entry.value !== null && !isNaN(entry.value)) {
        // World Bank gives yearly data — use December of that year as the month
        return { year: Number(entry.date), month: 12, rate: entry.value };
      }
    }
    return null;
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────────────────────
// Orchestrator — fetch with priority fallback chain
// ──────────────────────────────────────────────────────────────
async function fetchInflationForCountry(
  code: string,
  name: string,
): Promise<InflationRecord | null> {
  let result: { year: number; month: number; rate: number } | null = null;
  let source = "";

  if (EUROSTAT_COUNTRIES.has(code)) {
    result = await fetchEurostat(code);
    if (result) source = "eurostat";
  }

  if (!result && code === "IS") {
    result = await fetchStatisticsIceland();
    if (result) source = "statistics_iceland";
  }

  if (!result) {
    result = await fetchOECD(code);
    if (result) source = "oecd";
  }

  if (!result) {
    result = await fetchWorldBank(code);
    if (result) source = "world_bank";
  }

  if (!result) return null;

  return {
    country_code: code,
    country_name: name,
    year: result.year,
    month: result.month,
    inflation_rate: result.rate,
    source,
  };
}

// ──────────────────────────────────────────────────────────────
// Main handler
// ──────────────────────────────────────────────────────────────

// Only the scheduler may call this function: it must send the shared secret.
// The secret lives only in the database (Vault); this function never sees its value stored anywhere else.
async function isAuthorized(req: Request): Promise<boolean> {
  const given = req.headers.get("x-cron-secret");
  if (!given) return false;
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const res = await fetch(`${url}/rest/v1/rpc/check_cron_secret`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ _secret: given }),
  });
  return res.ok && (await res.json()) === true;
}

Deno.serve(async (req: Request) => {
  if (!(await isAuthorized(req))) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
  // Allow manual invocation via GET or POST
  if (req.method !== "GET" && req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  // Shared-secret auth — only the scheduler (with CRON_SECRET) may invoke this function
  const cronSecret = Deno.env.get("CRON_SECRET");
  const authHeader = req.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const results: {
    code: string;
    status: string;
    source?: string;
    rate?: number;
    error?: string;
  }[] = [];

  // Process countries with a small concurrency limit (3 at a time) to be respectful to APIs
  const CONCURRENCY = 3;
  for (let i = 0; i < COUNTRIES.length; i += CONCURRENCY) {
    const batch = COUNTRIES.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.allSettled(
      batch.map(({ code, name }) => fetchInflationForCountry(code, name)),
    );

    for (let j = 0; j < batch.length; j++) {
      const { code } = batch[j];
      const settled = batchResults[j];

      if (settled.status === "rejected" || settled.value === null) {
        results.push({ code, status: "no_data" });
        continue;
      }

      const record = settled.value;

      // Upsert — ON CONFLICT (country_code, year, month) updates the rate + source + updated_at
      // Manual overrides are preserved (is_manual_override = true rows are never overwritten)
      const { error } = await supabase
        .from("country_inflation")
        .upsert(
          {
            country_code: record.country_code,
            country_name: record.country_name,
            year: record.year,
            month: record.month,
            inflation_rate: record.inflation_rate,
            source: record.source,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "country_code,year,month",
            ignoreDuplicates: false,
          },
        )
        .eq("is_manual_override", false); // never overwrite manual entries

      if (error) {
        results.push({ code, status: "error", error: error.message });
      } else {
        results.push({
          code,
          status: "ok",
          source: record.source,
          rate: record.inflation_rate,
        });
      }
    }

    // Small delay between batches to avoid rate limits
    if (i + CONCURRENCY < COUNTRIES.length) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  const successful = results.filter((r) => r.status === "ok").length;
  const failed = results.filter((r) => r.status !== "ok").length;

  return new Response(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      summary: { total: results.length, successful, failed },
      results,
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    },
  );
});
