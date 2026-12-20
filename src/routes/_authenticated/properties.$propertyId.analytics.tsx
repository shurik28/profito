import { investedCapital, isInvestmentExpense } from "@/features/analytics/logic/investment";
import { marketValue } from "@/features/analytics/logic/unrealized";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Sparkles } from "lucide-react";

import { TopBar } from "@/components/shared/TopBar";
import { SectionCard } from "@/components/shared/SectionCard";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { Money } from "@/components/shared/Money";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { HealthScoreBadge } from "@/features/properties/components/HealthScoreBadge";
import { CompletenessBanner } from "@/features/dashboard/components/CompletenessBanner";
import { IncomeVsExpenseChart } from "@/features/analytics/components/charts/IncomeVsExpenseChart";
import { ExpenseBreakdownChart } from "@/features/analytics/components/charts/ExpenseBreakdownChart";

import { getProperty } from "@/features/properties/services/properties";
import { listExpenses } from "@/features/expenses/services/expenses";
import { listIncome } from "@/features/expenses/services/income";
import { computeHealth, dataCompletenessPct } from "@/features/analytics/logic/health";
import {
  roi as roiFn,
  capRate as capRateFn,
  paybackPeriod,
  irr as irrFn,
  realCapitalGrowthPct,
  realTotalReturnPct,
} from "@/features/analytics/logic/finance";
import { formatPercent } from "@/shared/lib/format";
import { useInflation } from "@/features/settings/hooks/useInflation";
import { inflationMonthLabel } from "@/features/settings/services/inflation";

export const Route = createFileRoute("/_authenticated/properties/$propertyId/analytics")({
  head: () => ({ meta: [{ title: "Property analytics — Profito" }] }),
  component: PropertyAnalyticsPage,
});

function PropertyAnalyticsPage() {
  const { propertyId } = Route.useParams();
  const [advanced, setAdvanced] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("profito.analytics.advanced") === "1";
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("profito.analytics.advanced", advanced ? "1" : "0");
  }, [advanced]);

  const propertyQ = useQuery({
    queryKey: ["property", propertyId],
    queryFn: () => getProperty(propertyId),
  });
  const expensesQ = useQuery({
    queryKey: ["expenses", { propertyId }],
    queryFn: () => listExpenses({ propertyId }),
  });
  const incomeQ = useQuery({
    queryKey: ["income", { propertyId }],
    queryFn: () => listIncome(propertyId),
  });

  const property = propertyQ.data;
  const expenses = useMemo(() => expensesQ.data ?? [], [expensesQ.data]);
  const income = useMemo(() => incomeQ.data ?? [], [incomeQ.data]);

  // Inflation — fetched for this property's country (analytics context only)
  // Does NOT affect nominal Capital Growth or Total Return values
  const inflationQ = useInflation(property?.country);

  const rentPeriods = useMemo(() => {
    let rp: Array<{ amount: number; startDate: string; endDate?: string | null }> = [];
    if (!property) return rp;
    try {
      const meta =
        typeof property.metadata === "string" ? JSON.parse(property.metadata) : property.metadata;
      if (meta && Array.isArray(meta.rentPeriods)) rp = meta.rentPeriods;
    } catch {
      // ignore
    }
    const shouldEstimate = !property.usage_status || property.usage_status === "rented";
    if (rp.length === 0 && property.estimated_monthly_rent && shouldEstimate) {
      const startDate =
        property.rental_start_date ||
        property.purchase_date ||
        new Date(property.created_at).toISOString().slice(0, 10);
      rp = [
        {
          amount: property.estimated_monthly_rent,
          startDate: startDate,
          endDate: null,
        },
      ];
    }
    return rp;
  }, [property]);

  const stats = useMemo(() => {
    const now = new Date();
    const ninety = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());

    const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const recentIncome = income.filter((i) => new Date(i.received_on) >= ninety);
    const recentExp = expenses.filter(
      (e) => new Date(e.spent_on) >= ninety && !isInvestmentExpense(e, property),
    );

    let monthlyIncome = 0;
    if (rentPeriods.length > 0) {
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
        sum += activePeriod ? activePeriod.amount : 0;
      });
      monthlyIncome = sum / 3;
    } else {
      const activeMonths = new Set<string>();
      recentIncome.forEach((i) => activeMonths.add(monthKey(new Date(i.received_on))));
      recentExp.forEach((e) => activeMonths.add(monthKey(new Date(e.spent_on))));
      const divisor = Math.max(1, activeMonths.size);
      monthlyIncome = recentIncome.reduce((s, i) => s + Number(i.amount), 0) / divisor;
    }

    const expDivisor = Math.max(
      1,
      new Set(recentExp.map((e) => monthKey(new Date(e.spent_on)))).size,
    );
    const monthlyExpenses = recentExp.reduce((s, e) => s + Number(e.amount), 0) / expDivisor;
    const cashFlow = monthlyIncome - monthlyExpenses;
    return {
      monthlyIncome,
      monthlyExpenses,
      cashFlow,
      hasRecentIncome: recentIncome.length > 0,
    };
  }, [income, expenses, rentPeriods]);

  const trend = useMemo(() => {
    const months: { key: string; label: string; income: number; expenses: number }[] = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: d.toLocaleDateString(undefined, { month: "short" }),
        income: 0,
        expenses: 0,
      });
    }
    const idx = new Map(months.map((m, i) => [m.key, i] as const));

    if (rentPeriods.length > 0) {
      months.forEach((b) => {
        const activePeriod = rentPeriods.find((rp) => {
          const start = rp.startDate.slice(0, 7);
          const end = rp.endDate ? rp.endDate.slice(0, 7) : null;
          return b.key >= start && (!end || b.key <= end);
        });
        if (activePeriod) {
          b.income += activePeriod.amount;
        }
      });
    } else {
      for (const i of income) {
        const d = new Date(i.received_on);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const j = idx.get(k);
        if (j !== undefined) months[j].income += Number(i.amount);
      }
    }
    for (const e of expenses) {
      if (isInvestmentExpense(e, property)) continue;
      const d = new Date(e.spent_on);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const j = idx.get(k);
      if (j !== undefined) months[j].expenses += Number(e.amount);
    }
    return months.map((m) => ({ month: m.label, income: m.income, expenses: m.expenses }));
  }, [income, expenses, rentPeriods]);

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      if (isInvestmentExpense(e, property)) continue;
      map.set(e.category, (map.get(e.category) ?? 0) + Number(e.amount));
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [expenses]);

  const yearlyPerformance = useMemo(() => {
    const map = new Map<number, { income: number; expenses: number }>();

    if (rentPeriods.length > 0) {
      const now = new Date();
      const currentYear = now.getFullYear();
      const startYear = currentYear - 5;

      for (let y = startYear; y <= currentYear; y++) {
        let yearlyIncome = 0;
        for (let m = 1; m <= 12; m++) {
          const mKey = `${y}-${String(m).padStart(2, "0")}`;
          const activePeriod = rentPeriods.find((rp) => {
            const start = rp.startDate.slice(0, 7);
            const end = rp.endDate ? rp.endDate.slice(0, 7) : null;
            return mKey >= start && (!end || mKey <= end);
          });
          if (activePeriod) yearlyIncome += activePeriod.amount;
        }
        if (yearlyIncome > 0) {
          const e = map.get(y) ?? { income: 0, expenses: 0 };
          e.income += yearlyIncome;
          map.set(y, e);
        }
      }
    } else {
      for (const i of income) {
        const y = new Date(i.received_on).getFullYear();
        const e = map.get(y) ?? { income: 0, expenses: 0 };
        e.income += Number(i.amount);
        map.set(y, e);
      }
    }

    for (const ex of expenses) {
      if (isInvestmentExpense(ex, property)) continue;
      const y = new Date(ex.spent_on).getFullYear();
      const e = map.get(y) ?? { income: 0, expenses: 0 };
      e.expenses += Number(ex.amount);
      map.set(y, e);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([y, v]) => ({ month: String(y), income: v.income, expenses: v.expenses }));
  }, [income, expenses, rentPeriods]);

  if (propertyQ.isLoading || !property) {
    return (
      <>
        <TopBar title="Analytics" />
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
          <Skeleton className="h-64 w-full rounded-2xl" />
        </main>
      </>
    );
  }

  const invested = investedCapital(property, expenses);
  const currentValue = marketValue(property);
  const annualCF = stats.cashFlow * 12;
  const roi = roiFn({ annualNetCashFlow: annualCF, totalInvested: invested });
  const cap = capRateFn({
    annualNetOperatingIncome: (stats.monthlyIncome - stats.monthlyExpenses) * 12,
    currentValue,
  });
  const payback = paybackPeriod({
    totalInvested: invested,
    annualNetCashFlow: annualCF,
  });
  const appreciation = invested > 0 ? ((currentValue - invested) / invested) * 100 : 0;

  const health = computeHealth({
    property,
    monthlyIncome: stats.monthlyIncome,
    monthlyExpenses: stats.monthlyExpenses,
    hasRecentIncome: stats.hasRecentIncome,
    expenseEntriesCount: expenses.length,
    invested,
  });
  const completeness = dataCompletenessPct(property);

  // Approximate IRR over assumed 10-year hold
  const irrCashFlows = [-invested];
  for (let y = 1; y <= 10; y++) irrCashFlows.push(annualCF);
  // Hypothetical sale at the market price (advanced estimate only, never part of profit).
  irrCashFlows[10] += currentValue;
  const irrValue = irrFn({ cashFlows: irrCashFlows });

  const inflationRecord = inflationQ.data ?? null;
  const inflationRate = inflationRecord?.inflation_rate ?? null;

  // Real returns — shown alongside nominals, nominals are UNCHANGED
  const realCapGrowth =
    inflationRate !== null ? realCapitalGrowthPct(appreciation, inflationRate) : null;
  const realRoi = inflationRate !== null ? realTotalReturnPct(roi, inflationRate) : null;

  return (
    <>
      <TopBar
        title={`${property.name} · Analytics`}
        description={[property.city, property.country].filter(Boolean).join(", ") || undefined}
        action={<HealthScoreBadge label={health.label} score={health.score} size="md" />}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/properties/$propertyId" params={{ propertyId }}>
            <ArrowLeft className="size-4" /> Back to property
          </Link>
        </Button>

        <CompletenessBanner percent={completeness} />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <KpiCard label="Monthly income" value={<Money value={stats.monthlyIncome} />} />
          <KpiCard label="Monthly expenses" value={<Money value={stats.monthlyExpenses} />} />
          <KpiCard label="Monthly profit" value={<Money value={stats.cashFlow} signed />} />
          <KpiCard
            label="Occupancy"
            value={stats.hasRecentIncome ? "Occupied" : "Vacant"}
            hint="Based on recent income"
          />
          <KpiCard
            label="Estimated payback"
            value={payback ? `${payback.toFixed(1)} yrs` : "—"}
            hint={
              inflationRecord ? (
                <span className="flex flex-col gap-0.5">
                  <span>Based on current cash flow</span>
                  <span className="text-muted-foreground">
                    {property.country} inflation: {inflationRecord.inflation_rate.toFixed(1)}% ·{" "}
                    {inflationMonthLabel(inflationRecord.month, inflationRecord.year)}
                  </span>
                </span>
              ) : (
                "Based on current cash flow"
              )
            }
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <SectionCard title="Income vs Expenses" description="The last 12 months at a glance.">
            <IncomeVsExpenseChart data={trend} />
          </SectionCard>

          <SectionCard title="Expense breakdown" description="Where your money is going.">
            {expenseBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No expenses logged yet for this property.
              </p>
            ) : (
              <ExpenseBreakdownChart data={expenseBreakdown} />
            )}
          </SectionCard>

          <SectionCard
            title="Yearly performance"
            description="How this property has performed year over year."
          >
            {yearlyPerformance.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Add income and expenses to see yearly trends.
              </p>
            ) : (
              <IncomeVsExpenseChart data={yearlyPerformance} />
            )}
          </SectionCard>

          <SectionCard
            title="Market price"
            description="Invested vs. market price today. An estimate, not counted as profit."
          >
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Invested
                  </div>
                  <div className="text-lg font-semibold tabular-nums">
                    <Money value={invested} />
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Market price
                  </div>
                  <div className="text-lg font-semibold tabular-nums">
                    <Money value={currentValue} />
                  </div>
                </div>
              </div>
              <div className="text-sm">
                <span className={appreciation >= 0 ? "text-success" : "text-destructive"}>
                  {appreciation >= 0 ? "+" : ""}
                  {formatPercent(appreciation, 1)}
                </span>{" "}
                <span className="text-muted-foreground">
                  unrealized gain (<Money value={currentValue - invested} signed />)
                </span>
              </div>
              <p className="flex items-center gap-1.5 text-[11px] text-primary/80">
                <Sparkles className="size-3" />
                Soon: AI-tracked market growth using comparable local sales.
              </p>
            </div>
          </SectionCard>
        </div>

        <SectionCard
          title="Investment Health"
          description="A simple read on this property's overall financial position."
        >
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <HealthScoreBadge label={health.label} score={health.score} size="md" />
              <span className="text-sm text-muted-foreground">out of 100</span>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {health.signals.map((s) => (
                <li key={s.label} className="flex items-center gap-2 text-sm">
                  <span
                    className={
                      "size-2 rounded-full " + (s.ok ? "bg-success" : "bg-muted-foreground/40")
                    }
                  />
                  <span className={s.ok ? "" : "text-muted-foreground"}>{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </SectionCard>

        <SectionCard
          title="Advanced analytics"
          description="Investor-grade metrics for deeper analysis."
          action={
            <Button variant="ghost" size="sm" onClick={() => setAdvanced((v) => !v)}>
              {advanced ? "Hide" : "Show advanced metrics"}
            </Button>
          }
        >
          {advanced ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard label="ROI" value={formatPercent(roi, 1)} />
              <KpiCard label="Cap rate" value={formatPercent(cap, 1)} />
              <KpiCard
                label="IRR (10-yr est., incl. sale at market price)"
                value={irrValue == null ? "—" : formatPercent(irrValue, 1)}
              />
              <KpiCard label="Unrealized gain" value={formatPercent(appreciation, 1)} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Advanced metrics like IRR, cap rate, and inflation-adjusted returns are hidden by
              default to keep things calm.
            </p>
          )}
        </SectionCard>
      </main>
    </>
  );
}
