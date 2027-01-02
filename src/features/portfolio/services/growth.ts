import { supabase } from "@/shared/supabase/client";
import { getExchangeRate } from "@/features/properties/services/rates";
import { listProperties } from "@/features/properties/services/properties";
import { listExpenses } from "@/features/expenses/services/expenses";
import { listIncome } from "@/features/expenses/services/income";
import { isInvestmentExpense } from "@/features/analytics/logic/investment";
import {
  carriedValue,
  computeGrowth,
  effectiveFrom,
  investmentXirr,
  isSetupExpense,
  periodStart,
  rentEarned,
  type Flow,
  type GrowthPeriod,
  type ValuePoint,
} from "@/features/analytics/logic/growth";
import { contributionFlows, tradeFlows } from "@/features/analytics/logic/contributions";
import { listCreditedRent } from "@/features/rent/services/rent";
import { accruedInterest } from "@/features/assets/logic/deposit";
import type { DepositCapitalization } from "@/features/assets/logic/deposit";
import { CATEGORY_GROUP } from "@/features/assets/services/assets";
import type { AssetCategoryId } from "../categories";

// The registry tables are not in the generated Supabase types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export type CategoryGrowth = {
  /** Money earned over the period, in USD. */
  gain: number;
  returnPct: number | null;
  /** Annualised return since the start, only when there is enough history. */
  yearlyPct: number | null;
  contributed: number;
  /** Change in value of assets with a market price (stocks, crypto, cash). */
  valueChange: number;
  /** Change in value you estimated yourself (real estate, other). Not counted as earned. */
  estimatedChange: number;
  income: number;
  expenses: number;
  value: number;
};

export type PortfolioGrowth = {
  period: GrowthPeriod;
  total: CategoryGrowth;
  byCategory: Record<AssetCategoryId, CategoryGrowth>;
  /** Earned from renting out and from deposit interest, over the period, in USD. */
  rentEarned: number;
  depositInterest: number;
};

type Parts = {
  values: ValuePoint[];
  flows: Flow[];
  income: number;
  expenses: number;
};

const IDS = ["real_estate", "financial", "crypto", "deposits", "cash", "other"] as const;

function emptyGrowth(): CategoryGrowth {
  return {
    gain: 0,
    returnPct: null,
    yearlyPct: null,
    contributed: 0,
    valueChange: 0,
    estimatedChange: 0,
    income: 0,
    expenses: 0,
    value: 0,
  };
}

const today = () => new Date().toISOString().slice(0, 10);

function inWindow(date: string, from: string | null, to: string) {
  const d = date.slice(0, 10);
  return (!from || d > from) && d <= to;
}

/**
 * Top-ups (+) and withdrawals (−) of an existing asset, recorded as transactions. They change the
 * asset's value but are money moved in or out by the owner, so growth treats them as contributions.
 */
async function listTopUps(): Promise<
  Array<{ assetId: string; date: string; amount: number; currency: string | null }>
> {
  const { data, error } = await db
    .from("transactions")
    .select("asset_id,type,category,amount,currency,occurred_on")
    .in("category", ["top_up", "withdraw"]);
  if (error) return [];
  return (
    (data ?? []) as Array<{
      asset_id: string | null;
      category: string;
      amount: number | string;
      currency: string | null;
      occurred_on: string;
    }>
  )
    .filter((r) => r.asset_id)
    .map((r) => ({
      assetId: r.asset_id as string,
      date: r.occurred_on.slice(0, 10),
      amount: (r.category === "withdraw" ? -1 : 1) * Number(r.amount),
      currency: r.currency,
    }));
}

export async function getPortfolioGrowth(period: GrowthPeriod): Promise<PortfolioGrowth> {
  const to = today();
  let from = periodStart(period, to);

  const [properties, expenses, income, assetsRes, valsRes, depsRes, movesRes, tradesRes] = await Promise.all([
    listProperties(),
    listExpenses(),
    listIncome(),
    db
      .from("assets")
      .select("id,currency,cost_basis,acquired_on,created_at,status,type:asset_types(group)")
      .neq("status", "archived"),
    db.from("asset_valuations").select("asset_id,value,currency,as_of"),
    db.from("deposit_details").select("*"),
    // Money the owner put in or took out by hand (top-ups, withdrawals): never profit.
    db
      .from("transactions")
      .select("asset_id,type,category,amount,occurred_on")
      .in("type", ["invest_buy", "invest_sell"])
      .in("category", ["top_up", "withdraw"]),
    // Trades made through the API: buys and sales with their real amounts.
    db
      .from("transactions")
      .select("asset_id,type,amount,occurred_on")
      .eq("ref_table", "api_import")
      .in("type", ["invest_buy", "invest_sell"]),
  ]);
  const credited = await listCreditedRent();
  const topUps = await listTopUps();
  // When everything was bought inside the period, "year" and "month" mean "since the start".
  const firstDates: string[] = [
    ...properties.map((p) => (p.purchase_date ?? p.created_at).slice(0, 10)),
    ...(assetsRes.data ?? []).map((a: { acquired_on: string | null; created_at: string }) =>
      (a.acquired_on ?? a.created_at).slice(0, 10),
    ),
  ].sort();
  from = effectiveFrom(from, firstDates[0] ?? null);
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
      // Unknown rate: that asset is left out of the totals.
    }
  }

  /** Assets valued by the owner, not by a market: their value change is shown apart. */
  const estimated = new Set<Parts>();
  const parts = new Map<AssetCategoryId, Parts[]>(IDS.map((id) => [id, [] as Parts[]]));
  const scale = (n: number, cur: string) => n * (rates.get(cur) ?? 0);
  const scaled = (p: Parts, cur: string): Parts => ({
    values: p.values.map((v) => ({ ...v, value: scale(v.value, cur) })),
    flows: p.flows.map((f) => ({ ...f, amount: scale(f.amount, cur) })),
    income: scale(p.income, cur),
    expenses: scale(p.expenses, cur),
  });

  let rentTotal = 0;
  let interestTotal = 0;

  // Real estate: purchase and capital spending are contributions, rent is income.
  for (const p of properties) {
    const cur = p.currency ?? "USD";
    const own = expenses.filter((e) => e.property_id === p.id);
    const periodsOf = p.rental_periods ?? [];
    const firstRent = periodsOf.length ? periodsOf.map((x) => x.startDate).sort()[0] : null;
    const isInvest = (e: (typeof own)[number]) =>
      isInvestmentExpense(e, p) || isSetupExpense(e, firstRent);
    const flows: Flow[] = [];
    if (p.purchase_price) {
      flows.push({
        date: (p.purchase_date ?? p.created_at).slice(0, 10),
        amount: Number(p.purchase_price),
      });
    }
    // Renovation entered on the property itself is also money put in.
    if (Number(p.renovation_cost) > 0) {
      flows.push({
        date: (p.purchase_date ?? p.created_at).slice(0, 10),
        amount: Number(p.renovation_cost),
      });
    }
    for (const e of own) {
      if (isInvest(e)) flows.push({ date: e.spent_on, amount: Number(e.amount) });
    }
    const vals: ValuePoint[] = (valsRes.data ?? [])
      .filter((v: { asset_id: string }) => v.asset_id === p.id)
      .map((v: { as_of: string; value: number }) => ({ date: v.as_of, value: Number(v.value) }));
    if (vals.length === 0 && (p.current_value ?? p.estimated_value)) {
      vals.push({ date: to, value: Number(p.current_value ?? p.estimated_value) });
    }
    // Contract periods give the rent; recorded payments are used only when there are none.
    const periods = p.rental_periods ?? [];
    const rent =
      periods.length > 0
        ? rentEarned(periods, from, to)
        : income
            .filter((i) => i.property_id === p.id && inWindow(i.received_on, from, to))
            .reduce((s, i) => s + Number(i.amount), 0);
    const running = own
      .filter((e) => !isInvest(e) && inWindow(e.spent_on, from, to))
      .reduce((s, e) => s + Number(e.amount), 0);
    rentTotal += scale(rent, cur);
    const part = scaled({ values: vals, flows, income: rent, expenses: running }, cur);
    estimated.add(part);
    parts.get("real_estate")!.push(part);
  }

  // Other assets: what was put in is the cost basis, deposits also earn interest.
  const deposits = new Map<
    string,
    {
      principal: number;
      rate: number;
      start: string;
      end: string | null;
      cap: DepositCapitalization;
    }
  >(
    (depsRes.data ?? []).map(
      (d: {
        asset_id: string;
        principal: number;
        rate_pct: number;
        start_date: string | null;
        end_date: string | null;
        capitalization: DepositCapitalization;
      }) => [
        d.asset_id,
        {
          principal: Number(d.principal),
          rate: Number(d.rate_pct),
          start: d.start_date ?? to,
          end: d.end_date,
          cap: d.capitalization,
        },
      ],
    ),
  );
  const catOfGroup = (g: string) =>
    (Object.keys(CATEGORY_GROUP) as Array<keyof typeof CATEGORY_GROUP>).find(
      (k) => CATEGORY_GROUP[k] === g,
    );

  for (const a of assetsRes.data ?? []) {
    const cat = catOfGroup(a.type?.group ?? "");
    if (!cat) continue;
    const cur = a.currency ?? "USD";
    const vals: ValuePoint[] = (valsRes.data ?? [])
      .filter((v: { asset_id: string }) => v.asset_id === a.id)
      .map((v: { as_of: string; value: number }) => ({ date: v.as_of, value: Number(v.value) }));
    const basis = a.cost_basis != null ? Number(a.cost_basis) : (vals[0]?.value ?? 0);
    const acquired = (a.acquired_on ?? a.created_at).slice(0, 10);
    const trades = ((tradesRes.data ?? []) as Array<{ asset_id: string | null }>).filter(
      (x) => x.asset_id === a.id,
    ) as unknown as Parameters<typeof tradeFlows>[0];
    const sorted = [...vals].sort((x, y) => x.date.localeCompare(y.date));
    // With API trades the cost basis (shrunk by every sale) is replaced by the real trade flows.
    const traded = tradeFlows(trades, acquired, sorted[0]?.value ?? null);
    const flows: Flow[] =
      traded.length > 0 ? traded : basis ? [{ date: acquired, amount: basis }] : [];
    // Top-ups and withdrawals the owner recorded (before the table exists the list is just empty).
    flows.push(
      ...contributionFlows(
        ((movesRes.data ?? []) as Array<{ asset_id: string | null }>).filter(
          (m) => m.asset_id === a.id,
        ) as unknown as Parameters<typeof contributionFlows>[0],
      ),
    );
    // Rent credited to this card is a top-up (the rent itself is counted under real estate).
    for (const c of credited) {
      if (c.assetId === a.id) flows.push({ date: c.date, amount: c.amount });
    }
    // Money added to or taken out of an existing asset later is not profit either.
    for (const t of topUps) {
      if (t.assetId === a.id && (t.currency ?? cur) === cur) {
        flows.push({ date: t.date, amount: t.amount });
      }
    }
    let inc = 0;
    const dep = deposits.get(a.id);
    if (cat === "deposits" && dep) {
      const terms = {
        principal: dep.principal,
        ratePct: dep.rate,
        startDate: dep.start,
        endDate: dep.end,
        capitalization: dep.cap,
      };
      const upTo = accruedInterest(terms, new Date(to + "T00:00:00Z"));
      const before = from ? accruedInterest(terms, new Date(from + "T00:00:00Z")) : 0;
      inc = Math.max(0, upTo - before);
      interestTotal += scale(inc, cur);
    }
    const part = scaled({ values: vals, flows, income: inc, expenses: 0 }, cur);
    if (cat === "other") estimated.add(part);
    parts.get(cat)!.push(part);
  }

  const mergeParts = (list: Parts[]): Parts => {
    const merged: Parts = {
      values: [],
      flows: list.flatMap((l) => l.flows),
      income: list.reduce((s, l) => s + l.income, 0),
      expenses: list.reduce((s, l) => s + l.expenses, 0),
    };
    // Sum values on every date any asset was valued (carry the latest value of each forward).
    const dates = [
      ...new Set(
        list.flatMap((l) => l.values.map((v) => v.date)).concat([to].concat(from ? [from] : [])),
      ),
    ].sort();
    merged.values = dates.map((d) => ({
      date: d,
      value: list.reduce((s, l) => s + carriedValue(l.values, l.flows, d), 0),
    }));
    return merged;
  };
  const growthOf = (list: Parts[]) => computeGrowth({ from, to, ...mergeParts(list) });

  const combine = (list: Parts[]): CategoryGrowth => {
    if (list.length === 0) return emptyGrowth();
    const merged = mergeParts(list);
    const g = computeGrowth({ from, to, ...merged });
    // Value change of owner-estimated assets is reported apart and left out of the earned total.
    const est = list.filter((l) => estimated.has(l));
    const estimatedChange = est.length ? growthOf(est).valueChange : 0;
    const gain = g.gain - estimatedChange;
    const returnPct = g.base > 0 ? (gain / g.base) * 100 : null;
    let yearly: number | null = null;
    const first = merged.flows.length ? merged.flows.map((f) => f.date).sort()[0] : null;
    if (first && (Date.parse(to) - Date.parse(first)) / 86_400_000 >= 90) {
      const r = investmentXirr(
        merged.flows,
        g.endValue + (period === "all" ? merged.income - merged.expenses : 0),
        to,
      );
      yearly = r == null ? null : r * 100;
    }
    return {
      gain,
      returnPct,
      yearlyPct: period === "all" ? yearly : null,
      contributed: g.contributed,
      valueChange: g.valueChange - estimatedChange,
      estimatedChange,
      income: g.income,
      expenses: g.expenses,
      value: g.endValue,
    };
  };

  const byCategory = Object.fromEntries(IDS.map((id) => [id, combine(parts.get(id)!)])) as Record<
    AssetCategoryId,
    CategoryGrowth
  >;
  const total = combine([...parts.values()].flat());
  return { period, total, byCategory, rentEarned: rentTotal, depositInterest: interestTotal };
}
