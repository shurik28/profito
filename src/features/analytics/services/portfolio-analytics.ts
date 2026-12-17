import { supabase } from "@/shared/supabase/client";
import { getExchangeRate } from "@/features/properties/services/rates";
import { listProperties } from "@/features/properties/services/properties";
import { CATEGORY_GROUP } from "@/features/assets/services/assets";
import type { AssetCategoryId } from "@/features/portfolio/categories";
import {
  carriedValue,
  periodStart,
  type Flow,
  type GrowthPeriod,
  type ValuePoint,
} from "../logic/growth";
import {
  firstActivity,
  portfolioSeries,
  sampleDates,
  type SeriesAsset,
  type SeriesPoint,
} from "../logic/portfolio-series";

// The registry tables are not in the generated Supabase types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export type Holding = {
  id: string;
  name: string;
  category: AssetCategoryId;
  /** Worth now, in USD. */
  valueUsd: number;
};

export type PortfolioHistory = {
  /** Value on evenly spaced dates over the chosen period, in USD. */
  series: SeriesPoint[];
  /** Largest positions today, biggest first. */
  holdings: Holding[];
};

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Value of the whole portfolio over time (every section) and its largest positions.
 * Amounts are in USD; the display currency is applied when they are shown.
 */
export async function getPortfolioHistory(period: GrowthPeriod): Promise<PortfolioHistory> {
  const to = today();
  const [properties, assetsRes, valsRes] = await Promise.all([
    listProperties(),
    db
      .from("assets")
      .select("id,name,currency,cost_basis,acquired_on,created_at,status,type:asset_types(group)")
      .neq("status", "archived"),
    db.from("asset_valuations").select("asset_id,value,as_of"),
  ]);
  if (assetsRes.error) throw assetsRes.error;
  if (valsRes.error) throw valsRes.error;

  const currencies = new Set<string>(["USD"]);
  for (const p of properties) currencies.add(p.currency ?? "USD");
  for (const a of assetsRes.data ?? []) currencies.add(a.currency ?? "USD");
  const rates = new Map<string, number>([["USD", 1]]);
  for (const c of currencies) {
    if (rates.has(c)) continue;
    try {
      rates.set(c, await getExchangeRate(c, "USD"));
    } catch {
      // Unknown rate: that asset is left out, like in the portfolio totals.
    }
  }

  const valuesOf = (id: string): ValuePoint[] =>
    (valsRes.data ?? [])
      .filter((v: { asset_id: string }) => v.asset_id === id)
      .map((v: { as_of: string; value: number }) => ({ date: v.as_of, value: Number(v.value) }));

  const items: Array<SeriesAsset & { id: string; name: string }> = [];

  for (const p of properties) {
    const rate = rates.get(p.currency ?? "USD");
    if (rate == null) continue;
    const values = valuesOf(p.id);
    const day = (p.purchase_date ?? p.created_at).slice(0, 10);
    const flows: Flow[] = [];
    if (p.purchase_price) flows.push({ date: day, amount: Number(p.purchase_price) });
    if (Number(p.renovation_cost) > 0) flows.push({ date: day, amount: Number(p.renovation_cost) });
    if (values.length === 0 && (p.current_value ?? p.estimated_value)) {
      values.push({ date: to, value: Number(p.current_value ?? p.estimated_value) });
    }
    items.push({ id: p.id, name: p.name, category: "real_estate", rate, values, flows });
  }

  for (const a of assetsRes.data ?? []) {
    const category = (Object.keys(CATEGORY_GROUP) as Array<keyof typeof CATEGORY_GROUP>).find(
      (k) => CATEGORY_GROUP[k] === a.type?.group,
    );
    const rate = rates.get(a.currency ?? "USD");
    if (!category || rate == null) continue;
    const values = valuesOf(a.id);
    const basis = a.cost_basis != null ? Number(a.cost_basis) : (values[0]?.value ?? 0);
    const flows: Flow[] = basis
      ? [{ date: (a.acquired_on ?? a.created_at).slice(0, 10), amount: basis }]
      : [];
    items.push({ id: a.id, name: a.name, category, rate, values, flows });
  }

  const start = periodStart(period, to) ?? firstActivity(items) ?? to;
  const dates = sampleDates(start > to ? to : start, to, 12);
  const series = portfolioSeries(items, dates);

  const holdings = items
    .map<Holding>((i) => ({
      id: i.id,
      name: i.name,
      category: i.category as AssetCategoryId,
      valueUsd: carriedValue(i.values, i.flows, to) * i.rate,
    }))
    .filter((h) => h.valueUsd > 0)
    .sort((a, b) => b.valueUsd - a.valueUsd);

  return { series, holdings };
}
