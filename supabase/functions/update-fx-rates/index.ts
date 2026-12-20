// Daily exchange-rate snapshot. Called by pg_cron once a day (see the migration).
// Stores USD-based rates from the free open.er-api.com service in `fx_rates`, so the app reads
// one small table instead of calling an outside service on every visit.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  {
    auth: { persistSession: false },
  },
);

const COOLDOWN_HOURS = 6;

// Only the currencies people here actually use, to keep the table small.
const CURRENCIES = new Set([
  "USD",
  "EUR",
  "GBP",
  "PLN",
  "UAH",
  "ISK",
  "CHF",
  "CZK",
  "SEK",
  "NOK",
  "DKK",
  "CAD",
  "AUD",
  "JPY",
  "TRY",
]);

// Only the scheduler may call this function: it must send the shared secret kept in Vault.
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
  if (!(await isAuthorized(req))) return json({ error: "Unauthorized" }, 401);
  const since = new Date(Date.now() - COOLDOWN_HOURS * 3_600_000).toISOString();
  const { data: recent } = await admin
    .from("fx_rates")
    .select("currency")
    .gte("updated_at", since)
    .limit(1);
  if (recent && recent.length > 0) return json({ skipped: "updated recently" });

  const res = await fetch("https://open.er-api.com/v6/latest/USD");
  if (!res.ok) return json({ error: `rate source answered ${res.status}` }, 502);
  const body = (await res.json()) as { result?: string; rates?: Record<string, number> };
  if (body.result !== "success" || !body.rates) return json({ error: "unexpected answer" }, 502);

  const now = new Date().toISOString();
  const rows = Object.entries(body.rates)
    .filter(([c, r]) => CURRENCIES.has(c) && Number.isFinite(r) && r > 0)
    .map(([currency, rate]) => ({ currency, rate, updated_at: now }));
  const { error } = await admin.from("fx_rates").upsert(rows, { onConflict: "currency" });
  if (error) return json({ error: error.message }, 500);
  return json({ updated: rows.length });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
