import { investedCapital, isInvestmentExpense } from "@/features/analytics/logic/investment";
import {
  listExpenses,
  getUpcomingExpenses,
  type Expense,
  type RecurringExpense,
} from "@/features/expenses/services/expenses";
import { listIncome, type Income } from "@/features/expenses/services/income";
import {
  listProperties,
  type Property,
  getActiveRent,
} from "@/features/properties/services/properties";
import { listEvents, type InvestmentEvent } from "@/features/dashboard/services/events";
import { listTenants, type Tenant } from "@/features/tenants/services/tenants";
import { roi as roiFn } from "@/features/analytics/logic/finance";
import { marketValue } from "@/features/analytics/logic/unrealized";
import { getExchangeRate } from "@/features/properties/services/rates";

export type PropertyStat = {
  property: Property;
  monthlyIncome: number;
  monthlyExpenses: number;
  cashFlow: number;
  roi: number;
  occupied: boolean;
  hasRecentIncome: boolean;
  expenseEntriesCount: number;
  activeTenant?: Tenant | null;
  upcomingTenant?: Tenant | null;
};

export type DashboardData = {
  properties: Property[];
  /** What was put in: purchase price, renovation and capital expenses. Used as portfolio value. */
  totalValue: number;
  /** Sum of the market values the owner entered. An estimate, never profit. */
  marketValue: number;
  totalInvested: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  netCashFlow: number;
  roi: number;
  occupancyPct: number;
  trend: Array<{ month: string; income: number; expenses: number; profit: number }>;
  byProperty: PropertyStat[];
  recentExpenses?: Expense[];
  upcomingExpenses?: (RecurringExpense & { next_date: string })[];
  recentIncome?: Income[];
  recentEvents?: InvestmentEvent[];
};

const MONTHS = 12;

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(d: Date) {
  return d.toLocaleDateString(undefined, { month: "short" });
}

export async function getDashboard(): Promise<DashboardData> {
  const [properties, expenses, income, upcomingExpenses, recentEvents, tenants] = await Promise.all(
    [
      listProperties(),
      listExpenses(),
      listIncome(),
      getUpcomingExpenses(),
      listEvents({ important_only: true }).then((e) => e.slice(0, 5)),
      listTenants(),
    ],
  );

  // Every property keeps its own currency; all totals below are in the base currency (USD).
  const rates = new Map<string, number>([["USD", 1]]);
  for (const cur of new Set(properties.map((p) => (p.currency ?? "USD").toUpperCase()))) {
    if (rates.has(cur)) continue;
    try {
      rates.set(cur, await getExchangeRate(cur, "USD"));
    } catch {
      // Unknown rate: keep the amount as is rather than dropping the property.
    }
  }
  const rateOfProperty = (p: Property | undefined) =>
    p ? (rates.get((p.currency ?? "USD").toUpperCase()) ?? 1) : 1;

  // Estimate based on the owner's market values, not money earned.
  const marketTotal = properties.reduce((s, p) => s + marketValue(p) * rateOfProperty(p), 0);
  const propertyById = new Map(properties.map((p) => [p.id, p] as const));
  // Investment expenses (improvements, or anything spent before the property is ready)
  // raise what was invested; only operating expenses count as running costs below.
  const operatingExpenses = expenses.filter(
    (e) => !isInvestmentExpense(e, propertyById.get(e.property_id ?? "")),
  );
  const totalInvested = properties.reduce(
    (s, p) =>
      s +
      investedCapital(
        p,
        expenses.filter((e) => e.property_id === p.id),
      ) *
        rateOfProperty(p),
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

  // Only operating expenses reduce monthly profit
  for (const e of operatingExpenses) {
    const k = monthKey(new Date(e.spent_on));
    const j = idx.get(k);
    if (j !== undefined) {
      buckets[j].expenses +=
        Number(e.amount) * rateOfProperty(propertyById.get(e.property_id ?? ""));
    }
  }

  // Calculate income for buckets per property
  for (const p of properties) {
    const rentPeriods = p.rental_periods || [];

    if (rentPeriods.length > 0) {
      buckets.forEach((b) => {
        const activePeriod = rentPeriods.find((rp) => {
          const start = rp.startDate.slice(0, 7);
          const end = rp.endDate ? rp.endDate.slice(0, 7) : null;
          return b.key >= start && (!end || b.key <= end);
        });
        if (activePeriod) {
          b.income += activePeriod.amount * rateOfProperty(p);
        }
      });
    } else {
      // fallback to actual records for this property
      const pIncome = income.filter((inc) => inc.property_id === p.id);
      for (const i of pIncome) {
        const k = monthKey(new Date(i.received_on));
        const j = idx.get(k);
        if (j !== undefined) buckets[j].income += Number(i.amount) * rateOfProperty(p);
      }
    }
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
    const rentPeriods = p.rental_periods || [];

    const propertyRecentIncome = income.filter(
      (i) => i.property_id === p.id && new Date(i.received_on) >= ninetyAgo,
    );
    const propertyRecentExpenses = operatingExpenses.filter(
      (e) => e.property_id === p.id && new Date(e.spent_on) >= ninetyAgo,
    );

    const activeMonths = new Set<string>();
    propertyRecentIncome.forEach((i) => activeMonths.add(monthKey(new Date(i.received_on))));
    propertyRecentExpenses.forEach((e) => activeMonths.add(monthKey(new Date(e.spent_on))));

    const divisor = Math.max(1, activeMonths.size);

    const rate = rateOfProperty(p);
    let inc = 0;
    if (rentPeriods.length > 0) {
      inc = getActiveRent(p) * rate;
    } else {
      inc = (propertyRecentIncome.reduce((s, i) => s + Number(i.amount), 0) / divisor) * rate;
    }

    const exp = (propertyRecentExpenses.reduce((s, e) => s + Number(e.amount), 0) / divisor) * rate;

    const cf = inc - exp;
    const invested =
      investedCapital(
        p,
        expenses.filter((e) => e.property_id === p.id),
      ) * rate;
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
      activeTenant: tenants.find((t) => t.property_id === p.id && t.status === "active") || null,
      upcomingTenant:
        tenants.find((t) => t.property_id === p.id && t.status === "upcoming") || null,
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
    totalValue: totalInvested,
    marketValue: marketTotal,
    totalInvested,
    monthlyIncome,
    monthlyExpenses,
    netCashFlow,
    roi: portfolioRoi,
    occupancyPct,
    trend,
    byProperty,
    recentExpenses: expenses.slice(0, 5),
    upcomingExpenses: upcomingExpenses.slice(0, 5),
    recentIncome: income.slice(0, 5),
    recentEvents,
  };
}
