import { supabase } from "@/shared/supabase/client";
import { listExpenses, deleteExpense } from "@/features/expenses/services/expenses";
import { listIncome, deleteIncome } from "@/features/expenses/services/income";
import { getExchangeRate } from "@/features/properties/services/rates";
import { CATEGORY_GROUP } from "@/features/assets/services/assets";
import { TOP_UP, WITHDRAW } from "@/features/analytics/logic/contributions";
import type { AssetCategoryId } from "@/features/portfolio/categories";

export type HistoryKind = "income" | "expense";

/** One row of the unified history. Mirrors the future `v_transaction_history` view. */
export type HistoryEntry = {
  id: string;
  kind: HistoryKind;
  occurredOn: string; // yyyy-mm-dd
  amount: number;
  /** ISO currency the amount was recorded in. */
  currency: string;
  category: AssetCategoryId;
  /** Free-form label such as "repairs" or "rent". */
  label: string;
  propertyId: string | null;
  /** Name of the asset (property, coin, deposit...) the row belongs to. */
  assetName: string | null;
  /** Raw transaction type, e.g. invest_buy; null for legacy income and expense rows. */
  txType: string | null;
  notes: string | null;
  /** Which table the row lives in, so edits and deletes can reach it. `assets` rows are read-only. */
  source: "expenses" | "income" | "transactions" | "assets";
};

type HistoryRow = {
  id: string;
  type: string;
  amount: number | string;
  currency: string | null;
  occurred_on: string;
  category: string | null;
  notes: string | null;
  asset_id: string | null;
  source_table: Exclude<HistoryEntry["source"], "assets">;
};

type UntypedClient = {
  from: (table: string) => {
    select: (cols: string) => {
      order: (
        col: string,
        o: { ascending: boolean },
      ) => Promise<{ data: HistoryRow[] | null; error: { code?: string } | null }>;
    };
    update: (v: Record<string, unknown>) => {
      eq: (c: string, v: string) => Promise<{ error: Error | null }>;
    };
    delete: () => { eq: (c: string, v: string) => Promise<{ error: Error | null }> };
  };
};
const db = supabase as unknown as UntypedClient;

const TX_INCOME = new Set(["income", "interest", "invest_sell"]);

/**
 * Unified history from `v_transaction_history` (expenses + income + transactions). While that
 * migration is not applied yet the view is missing, so we fall back to expenses + income.
 */
export async function listHistory(recordedIn = "USD"): Promise<HistoryEntry[]> {
  const { data, error } = await db
    .from("v_transaction_history")
    .select("id,type,amount,currency,occurred_on,category,notes,asset_id,source_table")
    .order("occurred_on", { ascending: false });
  if (error) return withAssets(await listLegacyHistory(recordedIn), recordedIn);
  const rows = (data ?? []).map<HistoryEntry>((r) => ({
    id: r.id,
    kind: TX_INCOME.has(r.type) ? "income" : "expense",
    occurredOn: r.occurred_on,
    amount: Number(r.amount),
    currency: r.currency ?? recordedIn,
    category: "real_estate",
    label: r.category ?? r.type,
    propertyId: r.asset_id,
    assetName: null,
    txType: r.source_table === "transactions" ? r.type : null,
    notes: r.notes,
    source: r.source_table,
  }));
  return withAssets(rows, recordedIn);
}

type AssetRow = {
  id: string;
  name: string;
  currency: string | null;
  cost_basis: number | null;
  acquired_on: string | null;
  created_at: string;
  type: { group: string } | null;
};

/**
 * Adds the other sections to the history: names and sections for trades that point at an asset,
 * and an "added" entry for every asset that has no recorded purchase (those added by hand).
 */
async function withAssets(rows: HistoryEntry[], recordedIn: string): Promise<HistoryEntry[]> {
  // The registry tables are not in the generated Supabase types yet.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reg = supabase as any;
  const { data, error } = await reg
    .from("assets")
    .select("id,name,currency,cost_basis,acquired_on,created_at,type:asset_types(group)")
    .neq("status", "archived");
  if (error) return rows;
  const assets = (data ?? []) as AssetRow[];
  const byId = new Map(assets.map((a) => [a.id, a]));
  const categoryOf = (group: string | undefined): AssetCategoryId | null =>
    (Object.keys(CATEGORY_GROUP) as Array<keyof typeof CATEGORY_GROUP>).find(
      (k) => CATEGORY_GROUP[k] === group,
    ) ?? null;

  const withBought = new Set<string>();
  const out = rows.map((r) => {
    const a = r.source === "transactions" && r.propertyId ? byId.get(r.propertyId) : undefined;
    if (!a) return r;
    // A top-up or withdrawal is not the purchase itself, so the "added" entry must stay.
    if (r.label !== TOP_UP && r.label !== WITHDRAW) withBought.add(a.id);
    return {
      ...r,
      category: categoryOf(a.type?.group) ?? r.category,
      assetName: a.name,
      propertyId: null,
    };
  });

  for (const a of assets) {
    const category = categoryOf(a.type?.group);
    if (!category || withBought.has(a.id) || !(Number(a.cost_basis) > 0)) continue;
    out.push({
      id: a.id,
      kind: "expense",
      occurredOn: (a.acquired_on ?? a.created_at).slice(0, 10),
      amount: Number(a.cost_basis),
      currency: a.currency ?? recordedIn,
      category,
      label: a.name,
      propertyId: null,
      assetName: a.name,
      txType: "added",
      notes: null,
      source: "assets",
    });
  }
  return out.sort((x, y) => y.occurredOn.localeCompare(x.occurredOn));
}

async function listLegacyHistory(recordedIn: string): Promise<HistoryEntry[]> {
  const [expenses, income] = await Promise.all([listExpenses(), listIncome()]);
  const rows: HistoryEntry[] = [
    ...expenses.map<HistoryEntry>((e) => ({
      id: e.id,
      kind: "expense",
      occurredOn: e.spent_on,
      amount: Number(e.amount),
      currency: recordedIn,
      category: "real_estate",
      label: String(e.category),
      propertyId: e.property_id ?? null,
      assetName: null,
      txType: null,
      notes: e.notes ?? null,
      source: "expenses",
    })),
    ...income.map<HistoryEntry>((i) => ({
      id: i.id,
      kind: "income",
      occurredOn: i.received_on,
      amount: Number(i.amount),
      currency: recordedIn,
      category: "real_estate",
      label: String((i as { source?: string }).source ?? "rent"),
      propertyId: i.property_id ?? null,
      assetName: null,
      txType: null,
      notes: (i as { notes?: string | null }).notes ?? null,
      source: "income",
    })),
  ];
  return rows.sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
}

export async function deleteHistoryEntry(entry: Pick<HistoryEntry, "id" | "source">) {
  if (entry.source === "expenses") return deleteExpense(entry.id);
  if (entry.source === "income") return deleteIncome(entry.id);
  if (entry.source === "assets") throw new Error("Archive this asset in its section instead.");
  const { error } = await db.from("transactions").delete().eq("id", entry.id);
  if (error) throw error;
}

export type HistoryEdit = { amount: number; occurredOn: string; notes: string | null };

/** Admin edit of amount, date and notes. The database policy is what enforces "admin only". */
export async function updateHistoryEntry(
  entry: Pick<HistoryEntry, "id" | "source">,
  edit: HistoryEdit,
) {
  if (entry.source === "assets") throw new Error("Change this asset in its section instead.");
  const values: Record<string, unknown> =
    entry.source === "expenses"
      ? { amount: edit.amount, spent_on: edit.occurredOn, notes: edit.notes }
      : entry.source === "income"
        ? { amount: edit.amount, received_on: edit.occurredOn, notes: edit.notes }
        : { amount: edit.amount, occurred_on: edit.occurredOn, notes: edit.notes };
  const { error } = await db.from(entry.source).update(values).eq("id", entry.id);
  if (error) throw error;
}

/**
 * Roles from the blueprint's `my_roles()` RPC. Until that migration exists the call fails; then the
 * signed-in user is the owner of their own data (RLS already scopes every row to them), so they
 * count as admin.
 */
export async function getMyRoles(): Promise<string[]> {
  const { data, error } = await (
    supabase.rpc as unknown as (fn: string) => Promise<{ data: unknown; error: unknown }>
  )("my_roles");
  if (error || !Array.isArray(data)) return ["admin"];
  return data.map(String);
}

/**
 * Rates from each currency found in the history into `target`. A currency whose rate cannot be
 * fetched is left out, so its rows stay in their own currency instead of showing a wrong total.
 */
export async function getRatesTo(
  currencies: string[],
  target: string,
): Promise<Record<string, number>> {
  const unique = [...new Set(currencies.map((c) => c.toUpperCase()))];
  const entries = await Promise.all(
    unique.map(async (c) => {
      try {
        return [c, await getExchangeRate(c, target)] as const;
      } catch {
        return null;
      }
    }),
  );
  return Object.fromEntries(entries.filter((e): e is readonly [string, number] => e !== null));
}
