import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { TopBar } from "@/components/app/TopBar";
import { SectionCard } from "@/components/app/SectionCard";
import { KpiCard } from "@/components/app/KpiCard";
import { Money } from "@/components/app/Money";
import { EmptyState } from "@/components/app/EmptyState";
import { ProfitTrendChart } from "@/components/app/charts/ProfitTrendChart";
import { IncomeVsExpenseChart } from "@/components/app/charts/IncomeVsExpenseChart";
import { ExpenseBreakdownChart } from "@/components/app/charts/ExpenseBreakdownChart";
import { PropertyComparisonChart } from "@/components/app/charts/PropertyComparisonChart";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDashboard } from "@/services/dashboard";
import { listExpenses } from "@/services/expenses";
import { formatPercent } from "@/lib/format";
import { inflationAdjusted } from "@/analytics/finance";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({ meta: [{ title: "Analytics — Rentiva" }] }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const [view, setView] = useState<"monthly" | "yearly">("monthly");
  const dashQ = useQuery({ queryKey: ["dashboard"], queryFn: getDashboard });
  const expQ = useQuery({ queryKey: ["expenses"], queryFn: () => listExpenses() });

  const trend = useMemo(() => {
    const base = dashQ.data?.trend ?? [];
    if (view === "monthly") return base;
    // collapse 12 months into one yearly bucket for the simple yearly view
    const sum = base.reduce(
      (a, b) => ({
        income: a.income + b.income,
        expenses: a.expenses + b.expenses,
        profit: a.profit + b.profit,
      }),
      { income: 0, expenses: 0, profit: 0 },
    );
    return [{ month: "This year", ...sum }];
  }, [dashQ.data, view]);

  const realTrend = useMemo(
    () =>
      (dashQ.data?.trend ?? []).map((t, i, arr) => ({
        month: t.month,
        profit: inflationAdjusted(t.profit, 3, (arr.length - 1 - i) / 12),
      })),
    [dashQ.data],
  );

  const breakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expQ.data ?? []) {
      map.set(e.category, (map.get(e.category) ?? 0) + Number(e.amount));
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        value,
      }))
      .sort((a, b) => b.value - a.value);
  }, [expQ.data]);

  const comparison = useMemo(
    () =>
      (dashQ.data?.byProperty ?? [])
        .map((s) => ({ name: s.property.name, roi: Number(s.roi.toFixed(2)) }))
        .sort((a, b) => b.roi - a.roi),
    [dashQ.data],
  );

  const isLoading = dashQ.isLoading || expQ.isLoading;
  const empty =
    !isLoading &&
    (dashQ.data?.properties.length ?? 0) === 0 &&
    (expQ.data?.length ?? 0) === 0;

  return (
    <>
      <TopBar
        title="Investment Analytics"
        description="The data behind your portfolio decisions."
        action={
          <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
            <TabsList>
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
              <TabsTrigger value="yearly">Yearly</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {empty ? (
          <EmptyState
            title="Not enough data yet"
            description="Add properties, income and expenses to unlock analytics."
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard
                label="Annual cash flow"
                loading={isLoading}
                value={<Money value={(dashQ.data?.netCashFlow ?? 0) * 12} signed />}
              />
              <KpiCard
                label="Portfolio ROI"
                loading={isLoading}
                value={formatPercent(dashQ.data?.roi ?? 0, 1)}
              />
              <KpiCard
                label="Occupancy"
                loading={isLoading}
                value={formatPercent(dashQ.data?.occupancyPct ?? 0, 0)}
              />
              <KpiCard
                label="Properties"
                loading={isLoading}
                value={`${dashQ.data?.properties.length ?? 0}`}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <SectionCard title="Profit performance">
                {isLoading ? (
                  <Skeleton className="h-[260px] w-full" />
                ) : (
                  <ProfitTrendChart data={trend} />
                )}
              </SectionCard>
              <SectionCard title="Income vs expenses">
                {isLoading ? (
                  <Skeleton className="h-[260px] w-full" />
                ) : (
                  <IncomeVsExpenseChart data={trend} />
                )}
              </SectionCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <SectionCard
                title="Expense breakdown"
                description="Where the money goes."
              >
                {isLoading ? (
                  <Skeleton className="h-[260px] w-full" />
                ) : breakdown.length === 0 ? (
                  <EmptyState title="No expenses yet" />
                ) : (
                  <ExpenseBreakdownChart data={breakdown} />
                )}
              </SectionCard>
              <SectionCard
                title="Property comparison"
                description="ROI across your portfolio."
              >
                {isLoading ? (
                  <Skeleton className="h-[260px] w-full" />
                ) : comparison.length === 0 ? (
                  <EmptyState title="Add a property to compare" />
                ) : (
                  <PropertyComparisonChart data={comparison} />
                )}
              </SectionCard>
            </div>

            <SectionCard
              title="Inflation-adjusted performance"
              description="Real profit assuming 3% annual inflation."
            >
              {isLoading ? (
                <Skeleton className="h-[260px] w-full" />
              ) : (
                <ProfitTrendChart data={realTrend.map((t) => ({ month: t.month, profit: t.profit }))} />
              )}
            </SectionCard>
          </>
        )}
      </main>
    </>
  );
}
