// Daily crypto price refresh. Called by pg_cron once a day (see the migration).
// For every active crypto holding: value = quantity x market price, stored as a new valuation
// with source 'api_imported'. Prices come from the public CoinGecko API (no key needed).
// Nothing secret is exposed: the function only reads public prices and writes valuations.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

/** Ticker -> CoinGecko id. Unknown tickers are skipped and reported back. */
const IDS: Record<string, string> = {
  BTC: "bitcoin", WBTC: "wrapped-bitcoin", ETH: "ethereum", USDT: "tether", USDC: "usd-coin",
  DAI: "dai", FDUSD: "first-digital-usd", TUSD: "true-usd", USDE: "ethena-usde", PYUSD: "paypal-usd",
  BNB: "binancecoin", SOL: "solana", XRP: "ripple", ADA: "cardano", DOGE: "dogecoin",
  TRX: "tron", TON: "the-open-network", AVAX: "avalanche-2", DOT: "polkadot", LINK: "chainlink",
  MATIC: "matic-network", POL: "polygon-ecosystem-token", LTC: "litecoin", BCH: "bitcoin-cash",
  ATOM: "cosmos", XLM: "stellar", NEAR: "near", UNI: "uniswap", AAVE: "aave", ARB: "arbitrum",
  OP: "optimism", APT: "aptos", SUI: "sui", INJ: "injective-protocol", ETC: "ethereum-classic",
  XMR: "monero", SHIB: "shiba-inu", PEPE: "pepe", FIL: "filecoin", HBAR: "hedera-hashgraph",
};

const COOLDOWN_HOURS = 6;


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
  // Throttle: the job runs daily, so repeated calls inside a few hours do nothing.
  const since = new Date(Date.now() - COOLDOWN_HOURS * 3_600_000).toISOString();
  const { data: recent } = await admin
    .from("asset_valuations")
    .select("id")
    .eq("source", "api_imported")
    .gte("created_at", since)
    .limit(1);
  if (recent && recent.length > 0) return json({ skipped: "updated recently" });

  const { data: rows, error } = await admin
    .from("holdings")
    .select("asset_id,user_id,symbol,quantity,assets!inner(currency,status,type_key)")
    .eq("assets.type_key", "crypto")
    .eq("assets.status", "active");
  if (error) return json({ error: error.message }, 500);

  const holdings = (rows ?? []) as Array<{
    asset_id: string;
    user_id: string;
    symbol: string;
    quantity: number;
    assets: { currency: string };
  }>;
  const unknown = new Set<string>();
  const known = holdings.filter((h) => {
    const ok = !!IDS[h.symbol.toUpperCase()];
    if (!ok) unknown.add(h.symbol);
    return ok;
  });
  if (known.length === 0) return json({ updated: 0, unknown: [...unknown] });

  const ids = [...new Set(known.map((h) => IDS[h.symbol.toUpperCase()]))];
  const currencies = [...new Set(known.map((h) => (h.assets.currency ?? "USD").toLowerCase()))];
  const url =
    "https://api.coingecko.com/api/v3/simple/price?ids=" +
    ids.join(",") +
    "&vs_currencies=" +
    currencies.join(",");
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) return json({ error: `price source answered ${res.status}` }, 502);
  const prices = (await res.json()) as Record<string, Record<string, number>>;

  const today = new Date().toISOString().slice(0, 10);
  let updated = 0;
  for (const h of known) {
    const cur = (h.assets.currency ?? "USD").toLowerCase();
    const price = prices[IDS[h.symbol.toUpperCase()]]?.[cur];
    if (!price || !(Number(h.quantity) > 0)) continue;
    const value = Math.round(Number(h.quantity) * price * 100) / 100;
    const { error: insErr } = await admin.from("asset_valuations").insert({
      asset_id: h.asset_id,
      user_id: h.user_id,
      value,
      currency: cur.toUpperCase(),
      as_of: today,
      source: "api_imported",
      note: `${h.symbol.toUpperCase()} @ ${price}`,
    });
    if (!insErr) updated++;
  }
  return json({ updated, unknown: [...unknown] });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
