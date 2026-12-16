// investments-api Edge Function
//
// Lets a trusted assistant (e.g. Claude in the user's "Investing" project) record stock, ETF,
// bond and crypto trades in Profito with a personal API token, created in Settings.
//
// Auth:   Authorization: Bearer pft_...   (only its SHA-256 hash is stored)
// Body:   JSON with an `action`:
//   { "action": "list" }
//   { "action": "buy",  "symbol": "BTC", "type": "crypto", "quantity": 0.01, "price": 95000,
//     "currency": "USD", "fee": 1.5, "date": "2026-12-16", "custodian": "WhiteBIT",
//     "name": "Bitcoin", "crypto_class": "bitcoin", "notes": "...", "ref": "<uuid>" }
//   { "action": "sell", "symbol": "BTC", "quantity": 0.005, "price": 99000, "custodian": "WhiteBIT", ... }
//   { "action": "price", "symbol": "BTC", "price": 97000, "custodian": "WhiteBIT", "date": "2026-12-20" }
//
// All writes run in one database function each, so a trade is recorded fully or not at all.
// `ref` (optional uuid) makes a call safe to retry: the same ref is never recorded twice.

import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const REQUIRED_SCOPE = "investments:write";

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function authenticate(req: Request): Promise<string | null> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!/^pft_[0-9a-f]{48}$/.test(token)) return null;
  const { data } = await admin
    .from("api_tokens")
    .select("id,user_id,scopes")
    .eq("token_hash", await sha256Hex(token))
    .is("revoked_at", null)
    .maybeSingle();
  if (!data || !(data.scopes as string[]).includes(REQUIRED_SCOPE)) return null;
  await admin.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return data.user_id as string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function num(v: unknown, field: string, { required = true } = {}): number | null {
  if (v === undefined || v === null || v === "") {
    if (required) throw new Error(`${field} is required`);
    return null;
  }
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) throw new Error(`${field} must be a number`);
  return n;
}

function str(v: unknown, max = 120): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
}

function date(v: unknown): string | null {
  const s = str(v, 10);
  if (s && !DATE_RE.test(s)) throw new Error("date must be YYYY-MM-DD");
  return s;
}

function currency(v: unknown): string {
  const s = (str(v, 10) ?? "USD").toUpperCase();
  if (!/^[A-Z]{3}$/.test(s)) throw new Error("currency must be a 3-letter code like USD, EUR, ISK");
  return s;
}

function ref(v: unknown): string | null {
  const s = str(v, 36);
  if (s && !UUID_RE.test(s)) throw new Error("ref must be a uuid");
  return s;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const userId = await authenticate(req);
  if (!userId) return json({ error: "Invalid or revoked token" }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Body must be JSON" }, 400);
  }

  try {
    switch (body.action) {
      case "list": {
        const { data, error } = await admin.rpc("api_list_holdings", { _user_id: userId });
        if (error) throw error;
        return json({ holdings: data });
      }
      case "buy":
      case "sell": {
        const { data, error } = await admin.rpc("api_record_trade", {
          _user_id: userId,
          _side: body.action,
          _symbol: str(body.symbol, 20),
          _quantity: num(body.quantity, "quantity"),
          _price: num(body.price, "price"),
          _currency: currency(body.currency),
          _fee: num(body.fee, "fee", { required: false }) ?? 0,
          _occurred_on: date(body.date),
          _custodian: str(body.custodian, 60),
          _type_key: str(body.type, 20),
          _name: str(body.name),
          _crypto_class: str(body.crypto_class, 10),
          _notes: str(body.notes, 500),
          _ref: ref(body.ref),
        });
        if (error) throw error;
        return json(data);
      }
      case "price": {
        const { data, error } = await admin.rpc("api_record_price", {
          _user_id: userId,
          _symbol: str(body.symbol, 20),
          _price: num(body.price, "price"),
          _custodian: str(body.custodian, 60),
          _as_of: date(body.date),
        });
        if (error) throw error;
        return json(data);
      }
      default:
        return json({ error: "action must be list, buy, sell or price" }, 400);
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : (e as { message?: string })?.message;
    return json({ error: message ?? "Request failed" }, 400);
  }
});
