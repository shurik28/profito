import { supabase } from "@/shared/supabase/client";
import type { AssetCategoryId } from "@/features/portfolio/categories";
import type { MoneyMove } from "@/features/analytics/logic/contributions";
import type { CryptoClass, EarnKind } from "../logic/crypto";
import type { DepositCapitalization } from "../logic/deposit";
import { getExchangeRate } from "@/features/properties/services/rates";

/** Category id in the UI -> `asset_types.group` in the database. */
export const CATEGORY_GROUP: Record<Exclude<AssetCategoryId, "real_estate">, string> = {
  financial: "financial",
  crypto: "crypto",
  deposits: "deposit",
  cash: "cash",
  other: "other",
};

/** Default asset type used when a person adds something to a category. */
export const DEFAULT_TYPE: Record<Exclude<AssetCategoryId, "real_estate">, string> = {
  financial: "stock",
  crypto: "crypto",
  deposits: "deposit",
  cash: "bank_account",
  other: "other",
};

/** Asset types a person can pick inside a category (only where there is a real choice). */
export const TYPE_CHOICES: Partial<Record<Exclude<AssetCategoryId, "real_estate">, string[]>> = {
  cash: ["bank_account", "e_wallet", "cash", "foreign_currency"],
  other: ["vehicle", "business", "collectible", "other"],
};

export type AssetItem = {
  id: string;
  name: string;
  typeKey: string;
  currency: string;
  /** Latest valuation in its own currency; null until a value is set. */
  value: number | null;
  asOf: string | null;
  symbol: string | null;
  quantity: number | null;
  cryptoClass: CryptoClass | null;
  deposit: DepositInfo | null;
  /** Where it is kept (exchange, service, wallet). */
  source: string | null;
};

export type DepositInfo = {
  bank: string | null;
  ratePct: number;
  startDate: string | null;
  endDate: string | null;
  capitalization: DepositCapitalization;
  principal: number;
};

// The registry tables are not in the generated Supabase types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export async function listAssetsByCategory(
  category: Exclude<AssetCategoryId, "real_estate">,
): Promise<AssetItem[]> {
  const { data, error } = await db
    .from("v_asset_value")
    .select("asset_id,name,type_key,value,value_currency,as_of")
    .eq("group", CATEGORY_GROUP[category])
    .eq("status", "active")
    .order("name");
  if (error) throw error;
  const rows = (data ?? []) as Array<{
    asset_id: string;
    name: string;
    type_key: string;
    value: number | null;
    value_currency: string | null;
    as_of: string | null;
  }>;
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.asset_id);
  // Independent lookups run in parallel, not one after another.
  const [holdingsRes, depsRes, srcRes] = await Promise.all([
    db.from("holdings").select("*").in("asset_id", ids),
    category === "deposits"
      ? db.from("deposit_details").select("*").in("asset_id", ids)
      : Promise.resolve({ data: [] as unknown[] }),
    // Optional column: ignore the error until the migration is applied.
    db.from("assets").select("id,storage_source").in("id", ids),
  ]);
  const holdings = holdingsRes.data;
  const byAsset = new Map<
    string,
    { symbol: string; quantity: number; cls: CryptoClass | null; custodian: string | null }
  >(
    (holdings ?? []).map(
      (h: {
        asset_id: string;
        symbol: string;
        quantity: number;
        category?: CryptoClass;
        custodian?: string | null;
      }) => [
        h.asset_id,
        {
          symbol: h.symbol,
          quantity: Number(h.quantity),
          cls: h.category ?? null,
          custodian: h.custodian?.trim() || null,
        },
      ],
    ),
  );

  const depositByAsset = new Map<string, DepositInfo>();
  for (const d of (depsRes.data ?? []) as Array<{
    asset_id: string;
    bank: string | null;
    rate_pct: number;
    start_date: string | null;
    end_date: string | null;
    capitalization: DepositCapitalization;
    principal: number;
  }>) {
    depositByAsset.set(d.asset_id, {
      bank: d.bank,
      ratePct: Number(d.rate_pct),
      startDate: d.start_date,
      endDate: d.end_date,
      capitalization: d.capitalization ?? "none",
      principal: Number(d.principal),
    });
  }

  const sources = new Map<string, string>();
  if (!(srcRes as { error?: unknown }).error) {
    for (const r of (srcRes.data ?? []) as Array<{ id: string; storage_source: string | null }>) {
      if (r.storage_source) sources.set(r.id, r.storage_source);
    }
  }

  return rows.map((r) => ({
    id: r.asset_id,
    // Exchanges are often only recorded on the holding (custodian), not on the asset.
    source: sources.get(r.asset_id) ?? byAsset.get(r.asset_id)?.custodian ?? null,
    name: r.name,
    typeKey: r.type_key,
    currency: r.value_currency ?? "USD",
    value: r.value == null ? null : Number(r.value),
    asOf: r.as_of,
    symbol: byAsset.get(r.asset_id)?.symbol ?? null,
    quantity: byAsset.get(r.asset_id)?.quantity ?? null,
    cryptoClass: byAsset.get(r.asset_id)?.cls ?? null,
    deposit: depositByAsset.get(r.asset_id) ?? null,
  }));
}

export type NewAssetInput = {
  category: Exclude<AssetCategoryId, "real_estate">;
  name: string;
  /** One of TYPE_CHOICES for the category; falls back to the category default. */
  typeKey?: string;
  currency: string;
  /** What the whole position is worth today. */
  value: number;
  /** Optional, for stocks and crypto. */
  symbol?: string;
  quantity?: number;
  /** Where it is kept: exchange, service, wallet. */
  source?: string;
  /** Crypto only. */
  cryptoClass?: CryptoClass;
  /** Deposits only. */
  deposit?: {
    bank?: string;
    ratePct: number;
    startDate?: string;
    endDate?: string;
    capitalization?: DepositCapitalization;
  };
};

export async function createAsset(input: NewAssetInput): Promise<string> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const userId = u.user.id;

  const { data: asset, error } = await db
    .from("assets")
    .insert({
      user_id: userId,
      type_key: input.typeKey ?? DEFAULT_TYPE[input.category],
      name: input.name,
      currency: input.currency,
      cost_basis: input.value,
      ...(input.source?.trim() ? { storage_source: input.source.trim() } : {}),
    })
    .select("id")
    .single();
  if (error) throw error;

  const { error: vErr } = await db.from("asset_valuations").insert({
    asset_id: asset.id,
    user_id: userId,
    value: input.value,
    currency: input.currency,
    source: "user_provided",
  });
  if (vErr) throw vErr;

  if (
    input.symbol &&
    input.quantity &&
    (input.category === "financial" || input.category === "crypto")
  ) {
    const { error: hErr } = await db.from("holdings").insert({
      asset_id: asset.id,
      user_id: userId,
      symbol: input.symbol.toUpperCase(),
      quantity: input.quantity,
      price_currency: input.currency,
      ...(input.category === "crypto" ? { category: input.cryptoClass ?? "altcoin" } : {}),
    });
    if (hErr) throw hErr;
  }

  if (input.category === "deposits" && input.deposit) {
    const { error: dErr } = await db.from("deposit_details").insert({
      asset_id: asset.id,
      user_id: userId,
      bank: input.deposit.bank?.trim() || null,
      principal: input.value,
      rate_pct: input.deposit.ratePct,
      start_date: input.deposit.startDate || new Date().toISOString().slice(0, 10),
      end_date: input.deposit.endDate || null,
      capitalization: input.deposit.capitalization ?? "none",
    });
    if (dErr) throw dErr;
  }

  return asset.id as string;
}

/** Adds a new valuation. Earlier values stay in the history. */
export async function updateAssetValue(assetId: string, value: number, currency: string) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { error } = await db.from("asset_valuations").insert({
    asset_id: assetId,
    user_id: u.user.id,
    value,
    currency,
    source: "user_provided",
  });
  if (error) throw error;
}

/**
 * Records money the owner put into (or took out of) an asset. It is a contribution, not profit:
 * the growth figures subtract it from the change in value.
 */
export async function recordContribution(
  assetId: string,
  move: MoneyMove,
  currency: string,
  date: string = new Date().toISOString().slice(0, 10),
) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { error } = await db.from("transactions").insert({
    user_id: u.user.id,
    asset_id: assetId,
    type: move.type,
    category: move.category,
    amount: move.amount,
    currency,
    occurred_on: date,
    source: "user_provided",
  });
  if (error) throw error;
}

export type AssetEdit = {
  name: string;
  typeKey?: string;
  source: string;
  symbol?: string;
  quantity?: number;
  deposit?: { bank: string; ratePct: number; endDate: string | null };
};

/** Edits the details of an asset (not its value; use updateAssetValue for that). */
export async function updateAssetDetails(asset: AssetItem, edit: AssetEdit) {
  const { error } = await db
    .from("assets")
    .update({
      name: edit.name.trim(),
      ...(edit.typeKey ? { type_key: edit.typeKey } : {}),
      storage_source: edit.source.trim() || null,
    })
    .eq("id", asset.id);
  if (error) throw error;

  if (asset.symbol != null && edit.symbol !== undefined) {
    const { error: hErr } = await db
      .from("holdings")
      .update({
        symbol: edit.symbol.trim().toUpperCase(),
        quantity: edit.quantity ?? asset.quantity,
        // Keep the exchange on the holding in step, so trades still find it.
        custodian: edit.source.trim() || null,
      })
      .eq("asset_id", asset.id);
    if (hErr) throw hErr;
  }
  if (asset.deposit && edit.deposit) {
    const { error: dErr } = await db
      .from("deposit_details")
      .update({
        bank: edit.deposit.bank.trim() || null,
        rate_pct: edit.deposit.ratePct,
        end_date: edit.deposit.endDate || null,
      })
      .eq("asset_id", asset.id);
    if (dErr) throw dErr;
  }
}

/** Sets where an asset is kept. Needs the storage_source column. */
export async function updateAssetSource(assetId: string, source: string) {
  const { error } = await db
    .from("assets")
    .update({ storage_source: source.trim() || null })
    .eq("id", assetId);
  if (error) throw error;
}

/** Hides an asset instead of deleting it, so history is kept. */
export async function archiveAsset(assetId: string) {
  const { error } = await db.from("assets").update({ status: "archived" }).eq("id", assetId);
  if (error) throw error;
}

export type CategoryTotal = { count: number; valueUsd: number };

/** Totals per category for everything except real estate, converted to the base currency (USD). */
export async function getAssetTotals(): Promise<
  Record<Exclude<AssetCategoryId, "real_estate">, CategoryTotal>
> {
  const empty = () => ({ count: 0, valueUsd: 0 });
  const totals = {
    financial: empty(),
    crypto: empty(),
    deposits: empty(),
    cash: empty(),
    other: empty(),
  };
  const { data, error } = await db
    .from("v_asset_value")
    .select("group,value,value_currency")
    .eq("status", "active")
    .neq("group", "real_estate");
  if (error) throw error;

  const rows = (data ?? []) as Array<{
    group: string;
    value: number | null;
    value_currency: string | null;
  }>;
  const rates = new Map<string, number>([["USD", 1]]);
  for (const cur of new Set(rows.map((r) => r.value_currency ?? "USD"))) {
    if (rates.has(cur)) continue;
    try {
      rates.set(cur, await getExchangeRate(cur, "USD"));
    } catch {
      // Unknown rate: the asset is still counted, but not added to the total.
    }
  }

  for (const r of rows) {
    const key = (Object.keys(CATEGORY_GROUP) as Array<keyof typeof CATEGORY_GROUP>).find(
      (k) => CATEGORY_GROUP[k] === r.group,
    );
    if (!key) continue;
    totals[key].count += 1;
    const rate = rates.get(r.value_currency ?? "USD");
    if (r.value != null && rate != null) totals[key].valueUsd += Number(r.value) * rate;
  }
  return totals;
}

export type EarnPosition = {
  id: string;
  assetId: string;
  kind: EarnKind;
  platform: string | null;
  /** Part of the holding that sits in Earn, in coins. */
  quantity: number;
  apyPct: number;
  /** When it started earning; falls back to when it was added. */
  startDate: string | null;
  endDate: string | null;
};

/** Active Earn positions. Each is a part of a holding, so totals never double count. */
export async function listEarnPositions(): Promise<EarnPosition[]> {
  const { data, error } = await db
    .from("earn_positions")
    .select("id,asset_id,kind,platform,quantity,apy_pct,start_date,end_date,created_at")
    .eq("status", "active")
    .order("created_at");
  if (error) throw error;
  return ((data ?? []) as Array<Record<string, unknown>>).map((e) => ({
    id: e.id as string,
    assetId: e.asset_id as string,
    kind: e.kind as EarnKind,
    platform: (e.platform as string | null) ?? null,
    quantity: Number(e.quantity),
    apyPct: Number(e.apy_pct ?? 0),
    startDate:
      (e.start_date as string | null) ?? (e.created_at as string | null)?.slice(0, 10) ?? null,
    endDate: (e.end_date as string | null) ?? null,
  }));
}

export type NewEarnInput = {
  assetId: string;
  quantity: number;
  kind: EarnKind;
  platform?: string;
  apyPct: number;
  startDate?: string;
  endDate?: string;
};

export async function addEarnPosition(input: NewEarnInput) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { error } = await db.from("earn_positions").insert({
    user_id: u.user.id,
    asset_id: input.assetId,
    quantity: input.quantity,
    kind: input.kind,
    platform: input.platform?.trim() || null,
    apy_pct: input.apyPct,
    ...(input.startDate ? { start_date: input.startDate } : {}),
    end_date: input.endDate || null,
  });
  if (error) throw error;
}

export type EarnEdit = {
  quantity: number;
  apyPct: number;
  platform: string;
  endDate: string | null;
};

/** Changes how much sits in Earn and on what terms. */
export async function updateEarnPosition(id: string, edit: EarnEdit) {
  const { error } = await db
    .from("earn_positions")
    .update({
      quantity: edit.quantity,
      apy_pct: edit.apyPct,
      platform: edit.platform.trim() || null,
      end_date: edit.endDate || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
}

/** Closing keeps the record; the coins simply stop counting as Earn. */
export async function closeEarnPosition(id: string) {
  const { error } = await db.from("earn_positions").update({ status: "closed" }).eq("id", id);
  if (error) throw error;
}
