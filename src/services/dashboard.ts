import { listExpenses, type Expense } from "./expenses";
import { listIncome, type Income } from "./income";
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
  recentExpenses?: Expense[];
  recentIncome?: Income[];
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

  // Add expenses to buckets as normal
  for (const e of expenses) {
    const k = monthKey(new Date(e.spent_on));
    const j = idx.get(k);
    if (j !== undefined) buckets[j].expenses += Number(e.amount);
  }

  // Calculate income for buckets per property
  for (const p of properties) {
    let rentPeriods: Array<{ amount: number; startDate: string; endDate?: string | null }> = [];
    try {
      const meta = typeof p.metadata === "string" ? JSON.parse(p.metadata) : p.metadata;
      if (meta && Array.isArray(meta.rentPeriods)) {
        rentPeriods = meta.rentPeriods;
      }
    } catch {
      // ignore
    }

    const shouldEstimate = !p.usage_status || p.usage_status === "rented";
    if (rentPeriods.length === 0 && p.estimated_monthly_rent && shouldEstimate) {
      const startDate = p.rental_start_date || p.purchase_date || new Date(p.created_at).toISOString().slice(0, 10);
      rentPeriods = [{
        amount: p.estimated_monthly_rent,
        startDate: startDate,
        endDate: null
      }];
    }

    if (rentPeriods.length > 0) {
      buckets.forEach((b) => {
        const activePeriod = rentPeriods.find((rp) => {
          const start = rp.startDate.slice(0, 7);
          const end = rp.endDate ? rp.endDate.slice(0, 7) : null;
          return b.key >= start && (!end || b.key <= end);
        });
        if (activePeriod) {
          b.income += activePeriod.amount;
        } else if (p.estimated_monthly_rent && shouldEstimate) {
          b.income += p.estimated_monthly_rent;
        }
      });
    } else {
      // fallback to actual records for this property
      const pIncome = income.filter((inc) => inc.property_id === p.id);
      for (const i of pIncome) {
        const k = monthKey(new Date(i.received_on));
        const j = idx.get(k);
        if (j !== undefined) buckets[j].income += Number(i.amount);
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
    let rentPeriods: Array<{ amount: number; startDate: string; endDate?: string | null }> = [];
    try {
      const meta = typeof p.metadata === "string" ? JSON.parse(p.metadata) : p.metadata;
      if (meta && Array.isArray(meta.rentPeriods)) {
        rentPeriods = meta.rentPeriods;
      }
    } catch {
      // ignore
    }

    const shouldEstimate = !p.usage_status || p.usage_status === "rented";
    if (rentPeriods.length === 0 && p.estimated_monthly_rent && shouldEstimate) {
      const startDate = p.rental_start_date || p.purchase_date || new Date(p.created_at).toISOString().slice(0, 10);
      rentPeriods = [{
        amount: p.estimated_monthly_rent,
        startDate: startDate,
        endDate: null
      }];
    }

    const propertyRecentIncome = income.filter(
      (i) => i.property_id === p.id && new Date(i.received_on) >= ninetyAgo,
    );
    const propertyRecentExpenses = expenses.filter(
      (e) => e.property_id === p.id && new Date(e.spent_on) >= ninetyAgo,
    );

    const activeMonths = new Set<string>();
    propertyRecentIncome.forEach((i) => activeMonths.add(monthKey(new Date(i.received_on))));
    propertyRecentExpenses.forEach((e) => activeMonths.add(monthKey(new Date(e.spent_on))));

    const divisor = Math.max(1, activeMonths.size);

    let inc = 0;
    if (rentPeriods.length > 0) {
      // average over the last 3 months
      const monthKeys = [0, 1, 2].map((offset) => {
        const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
        return monthKey(d);
      });
      let sum = 0;
      monthKeys.forEach((mKey) => {
        const activePeriod = rentPeriods.find((rp) => {
          const start = rp.startDate.slice(0, 7);
          const end = rp.endDate ? rp.endDate.slice(0, 7) : null;
          return mKey >= start && (!end || mKey <= end);
        });
        sum += activePeriod ? activePeriod.amount : (shouldEstimate ? (p.estimated_monthly_rent || 0) : 0);
      });
      inc = sum / 3;
    } else {
      inc = propertyRecentIncome.reduce((s, i) => s + Number(i.amount), 0) / divisor;
    }

    const exp = propertyRecentExpenses.reduce((s, e) => s + Number(e.amount), 0) / divisor;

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
    recentExpenses: expenses.slice(0, 5),
    recentIncome: income.slice(0, 5),
  };
}
