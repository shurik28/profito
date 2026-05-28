import { listExpenses } from "./expenses";
import { listIncome } from "./income";
import { listProperties, type Property } from "./properties";
import { roi as roiFn } from "@/analytics/finance";

export type PropertyStat = {
  property: Property;
  monthlyIncome: number;
  monthlyExpenses: number;
  cashFlow: number;
  roi: number;
  occupied: boolean;
  hasRecentIncome: boolean;
  expenseEntriesCount: number;
};

export type DashboardData = {
  properties: Property[];
  totalValue: number;
  totalInvested: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  netCashFlow: number;
  roi: number;
  occupancyPct: number;
  trend: Array<{ month: string; income: number; expenses: number; profit: number }>;
  byProperty: PropertyStat[];
};

const MONTHS = 12;

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(d: Date) {
  return d.toLocaleDateString(undefined, { month: "short" });
}

export async function getDashboard(): Promise<DashboardData> {
  const [properties, expenses, income] = await Promise.all([
    listProperties(),
    listExpenses(),
    listIncome(),
  ]);

  const totalValue = properties.reduce(
    (s, p) => s + Number(p.current_value ?? p.purchase_price ?? 0),
    0,
  );
  const totalInvested = properties.reduce(
    (s, p) => s + Number(p.purchase_price ?? 0) + Number(p.renovation_cost ?? 0),
    0,
  );

  // build 12-month trend
  const now = new Date();
  const buckets: { key: string; label: string; income: number; expenses: number }[] = [];
  for (let i = MONTHS - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: monthKey(d), label: monthLabel(d), income: 0, expenses: 0 });
  }
  const idx = new Map(buckets.map((b, i) => [b.key, i] as const));
  for (const i of income) {
    const k = monthKey(new Date(i.received_on));
    const j = idx.get(k);
    if (j !== undefined) buckets[j].income += Number(i.amount);
  }
  for (const e of expenses) {
    const k = monthKey(new Date(e.spent_on));
    const j = idx.get(k);
    if (j !== undefined) buckets[j].expenses += Number(e.amount);
  }
  const trend = buckets.map((b) => ({
    month: b.label,
    income: b.income,
    expenses: b.expenses,
    profit: b.income - b.expenses,
  }));

  // last 30 days monthly snapshot
  const recent = trend[trend.length - 1] ?? { income: 0, expenses: 0, profit: 0 };
  const monthlyIncome = recent.income;
  const monthlyExpenses = recent.expenses;
  const netCashFlow = monthlyIncome - monthlyExpenses;

  // per-property stats (use last 90 days averaged to monthly)
  const ninetyAgo = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
  const byProperty: PropertyStat[] = properties.map((p) => {
    const propertyRecentIncome = income.filter(
      (i) => i.property_id === p.id && new Date(i.received_on) >= ninetyAgo,
    );
    const inc = propertyRecentIncome.reduce((s, i) => s + Number(i.amount), 0) / 3;
    const exp =
      expenses
        .filter((e) => e.property_id === p.id && new Date(e.spent_on) >= ninetyAgo)
        .reduce((s, e) => s + Number(e.amount), 0) / 3;
    const cf = inc - exp;
    const invested = Number(p.purchase_price ?? 0) + Number(p.renovation_cost ?? 0);
    const roi = roiFn({ annualNetCashFlow: cf * 12, totalInvested: invested });
    const occupied = p.usage_status ? p.usage_status === "rented" : inc > 0;
    const hasRecentIncome = propertyRecentIncome.length > 0;
    const expenseEntriesCount = expenses.filter((e) => e.property_id === p.id).length;

    return {
      property: p,
      monthlyIncome: inc,
      monthlyExpenses: exp,
      cashFlow: cf,
      roi,
      occupied,
      hasRecentIncome,
      expenseEntriesCount,
    };
  });

  const occupancyPct = properties.length
    ? (byProperty.filter((s) => s.occupied).length / properties.length) * 100
    : 0;
  const annualNet = byProperty.reduce((s, p) => s + p.cashFlow * 12, 0);
  const portfolioRoi = roiFn({
    annualNetCashFlow: annualNet,
    totalInvested,
  });

  return {
    properties,
    totalValue,
    totalInvested,
    monthlyIncome,
    monthlyExpenses,
    netCashFlow,
    roi: portfolioRoi,
    occupancyPct,
    trend,
    byProperty,
  };
}
