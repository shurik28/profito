import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Sparkles, TrendingUp, TrendingDown, Lock } from "lucide-react";

import { RealEstateTabs } from "@/features/properties/components/RealEstateTabs";
import { TopBar } from "@/components/shared/TopBar";
import { SectionCard } from "@/components/shared/SectionCard";
import { GrowthDetails } from "@/features/portfolio/components/GrowthCard";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { Money } from "@/components/shared/Money";
import { EmptyState } from "@/components/shared/EmptyState";
import { IncomeVsExpenseChart } from "@/features/analytics/components/charts/IncomeVsExpenseChart";
import { ExpenseBreakdownChart } from "@/features/analytics/components/charts/ExpenseBreakdownChart";
import { PropertyComparisonChart } from "@/features/analytics/components/charts/PropertyComparisonChart";
import { PortfolioAppreciationChart } from "@/features/analytics/components/charts/PortfolioAppreciationChart";
import { PortfolioRentHistoryChart } from "@/features/analytics/components/charts/PortfolioRentHistoryChart";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDashboard } from "@/features/dashboard/services/dashboard";
import { listExpenses } from "@/features/expenses/services/expenses";
import { listIncome } from "@/features/expenses/services/income";
import { formatPercent } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { useInflationMap } from "@/features/settings/hooks/useInflation";
import {
  weightedPortfolioInflation,
  realCapitalGrowthPct,
  realTotalReturnPct,
} from "@/features/analytics/logic/finance";
import { marketValue } from "@/features/analytics/logic/unrealized";
import { inflationMonthLabel } from "@/features/settings/services/inflation";

export const Route = createFileRoute("/_authenticated/properties/analytics")({
  head: () => ({ meta: [{ title: "Analytics — Profito" }] }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const [view, setView] = useState<"monthly" | "yearly">("monthly");
  const dashQ = useQuery({ queryKey: ["dashboard"], queryFn: getDashboard });
  const expQ = useQuery({ queryKey: ["expenses"], queryFn: () => listExpenses() });
  const incQ = useQuery({ queryKey: ["income"], queryFn: () => listIncome() });

  const propertiesCount = dashQ.data?.properties.length ?? 0;

  // Capital Growth
  const totalValue = dashQ.data?.totalValue ?? 0;
  const totalInvested = dashQ.data?.totalInvested ?? 0;
  // Growth compares value with purchase prices: improvements do not count as lost value.
  const totalPurchase =
    dashQ.data?.properties.reduce((sum, p) => sum + Number(p.purchase_price ?? 0), 0) ?? 0;
  const renovationTotal =
    dashQ.data?.properties.reduce((sum, p) => sum + Number(p.renovation_cost ?? 0), 0) ?? 0;
  const capitalGrowth = totalValue - totalPurchase;
  const capitalGrowthPct = totalPurchase > 0 ? (capitalGrowth / totalPurchase) * 100 : 0;

  // Rental Performance
  let startingRent = 0;
  let rentedPropertiesCount = 0;
  dashQ.data?.properties.forEach((p) => {
    if (p.rental_periods && p.rental_periods.length > 0) {
      const sorted = [...p.rental_periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
      startingRent += Number(sorted[0].amount);
    }
    if (p.usage_status === "rented") rentedPropertiesCount++;
  });
  const currentRent = dashQ.data?.monthlyIncome ?? 0;
  const rentalGrowth = currentRent - startingRent;
  const rentalGrowthPct = startingRent > 0 ? (rentalGrowth / startingRent) * 100 : 0;

  // Total Return
  const totalHistoricalIncome = incQ.data?.reduce((sum, i) => sum + Number(i.amount), 0) ?? 0;
  const totalHistoricalExpenses = expQ.data?.reduce((sum, e) => sum + Number(e.amount), 0) ?? 0;
  const rentalProfitEarned = totalHistoricalIncome - totalHistoricalExpenses;
  // Recorded expenses are already in the profit; the renovation field is not, so take it off here.
  // Profit is real money only. Market price growth (capitalGrowth) is an unrealized estimate and
  // is shown apart; it is never added in.
  const totalReturn = rentalProfitEarned - renovationTotal;

  const trend = useMemo(() => {
    const base = dashQ.data?.trend ?? [];
    if (view === "monthly") return base;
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

  const comparison = useMemo(() => {
    return (dashQ.data?.byProperty ?? [])
      .map((s) => {
        const p = s.property;
        const pPurchasePrice = Number(p.purchase_price || 0);
        const pCurrentValue = marketValue(p);
        const pCapGrowth = pCurrentValue - pPurchasePrice;

        const pInc =
          incQ.data
            ?.filter((i) => i.property_id === p.id)
            .reduce((sum, i) => sum + Number(i.amount), 0) ?? 0;
        const pExp =
          expQ.data
            ?.filter((e) => e.property_id === p.id)
            .reduce((sum, e) => sum + Number(e.amount), 0) ?? 0;
        const pProfit = pInc - pExp;

        return {
          name: p.name,
          totalReturn: pProfit,
          capitalGrowth: pCapGrowth,
          cashFlow: s.cashFlow,
        };
      })
      .sort((a, b) => b.totalReturn - a.totalReturn);
  }, [dashQ.data, incQ.data, expQ.data]);

  const isLoading = dashQ.isLoading || expQ.isLoading || incQ.isLoading;
  const empty = !isLoading && propertiesCount === 0;

  // ── Inflation (analytics context only) ──────────────────────────────────────
  // Fetches inflation for all property countries.
  // IMPORTANT: These rates do NOT modify any property values, capital growth,
  // total return, or portfolio values. They only provide real-return context.
  const allCountryCodes = (dashQ.data?.properties ?? [])
    .map((p) => p.country)
    .filter(Boolean) as string[];
  const inflationMapQ = useInflationMap(allCountryCodes);
  const inflationMap = useMemo(() => inflationMapQ.data ?? {}, [inflationMapQ.data]);

  // Weighted average inflation across the portfolio (weighted by purchase price / invested capital)
  const portfolioInflationRate = useMemo(() => {
    const props = dashQ.data?.properties ?? [];
    return weightedPortfolioInflation(
      props.map((p) => ({
        inflationRate: p.country
          ? (inflationMap[p.country.toUpperCase()]?.inflation_rate ?? null)
          : null,
        investedCapital: Number(p.purchase_price || 0),
      })),
    );
  }, [dashQ.data, inflationMap]);

  // Real returns — purely additive context. Nominals below are NEVER changed.
  const realCapGrowthPctVal =
    portfolioInflationRate !== null
      ? realCapitalGrowthPct(capitalGrowthPct, portfolioInflationRate)
      : null;
  const totalReturnPct = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : null;
  const realTotalReturnPctVal =
    portfolioInflationRate !== null && totalReturnPct !== null
      ? realTotalReturnPct(totalReturnPct, portfolioInflationRate)
      : null;

  // Find a representative inflation record to show the data date
  const sampleInflationRecord = Object.values(inflationMap)[0] ?? null;

  return (
    <>
      <TopBar
        title="Investment Analytics"
        description="The complete picture of your investment performance."
        filters={
          <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
            <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl">
              <TabsTrigger value="monthly" className="rounded-lg text-[15px]">
                Monthly
              </TabsTrigger>
              <TabsTrigger value="yearly" className="rounded-lg text-[15px]">
                Yearly
              </TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <RealEstateTabs />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 relative">
        {empty ? (
          <EmptyState
            title="Not enough data yet"
            description="Add properties, income and expenses to unlock analytics."
          />
        ) : (
          <>
            <GrowthDetails />
            {/* Investment Snapshot */}
            <h2 className="text-sm font-semibold tracking-wide text-foreground uppercase mt-2">
              Investment Snapshot
            </h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard
                label="Portfolio Value"
                loading={isLoading}
                value={<Money value={totalValue} />}
                hint={`${propertiesCount} properties`}
              />
              <KpiCard
                label="Unrealized gain"
                loading={isLoading}
                tooltip="Market price minus purchase price. This is your own estimate, not money received, so it is not part of profit."
                value={
                  <div
                    className={cn(
                      "flex items-center gap-1.5",
                      capitalGrowth >= 0 ? "text-success" : "text-destructive",
                    )}
                  >
                    {capitalGrowth >= 0 ? "+" : ""}
                    <Money value={capitalGrowth} />
                  </div>
                }
                hint={
                  <span className="flex flex-col gap-0.5">
                    <span>
                      {capitalGrowth >= 0 ? "+" : ""}
                      {formatPercent(capitalGrowthPct, 1)} on market price
                    </span>
                    {realCapGrowthPctVal !== null && (
                      <span
                        className={cn(
                          "font-medium",
                          realCapGrowthPctVal >= 0 ? "text-success" : "text-destructive",
                        )}
                      >
                        Real: {realCapGrowthPctVal >= 0 ? "+" : ""}
                        {formatPercent(realCapGrowthPctVal, 1)} after{" "}
                        {portfolioInflationRate!.toFixed(1)}% inflation
                      </span>
                    )}
                  </span>
                }
              />
              <KpiCard
                label="Profit earned"
                loading={isLoading}
                tooltip="Rent received minus expenses. Market price changes are not included."
                value={
                  <div
                    className={cn(
                      "flex items-center gap-1.5",
                      totalReturn >= 0 ? "text-primary" : "text-destructive",
                    )}
                  >
                    <Money value={totalReturn} />
                  </div>
                }
                hint={
                  <span className="flex flex-col gap-0.5">
                    <span>
                      {totalReturnPct !== null
                        ? `${totalReturnPct >= 0 ? "+" : ""}${formatPercent(totalReturnPct, 1)} nominal`
                        : "Rent minus expenses"}
                    </span>
                    {realTotalReturnPctVal !== null && (
                      <span
                        className={cn(
                          "font-medium",
                          realTotalReturnPctVal >= 0 ? "text-success" : "text-destructive",
                        )}
                      >
                        Real: {realTotalReturnPctVal >= 0 ? "+" : ""}
                        {formatPercent(realTotalReturnPctVal, 1)} after{" "}
                        {portfolioInflationRate!.toFixed(1)}% inflation
                      </span>
                    )}
                  </span>
                }
              />
              <KpiCard
                label="Investment Health"
                tooltip="Average ROI across all properties in your portfolio."
                loading={isLoading}
                value={formatPercent(dashQ.data?.roi ?? 0, 1)}
                hint="Portfolio ROI"
              />
            </div>
            {/* NEW SECTION 2 & 3: Capital Growth and Rental Performance */}
            <div className="grid gap-6 lg:grid-cols-2">
              <SectionCard
                title="Market price"
                description="Estimate of how your objects are priced today. Not counted as profit."
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 border-b border-border/40 pb-4">
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1">
                        Purchase Price
                      </div>
                      <div className="font-bold tabular-nums text-foreground">
                        <Money value={totalInvested} />
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1">
                        Market price (estimate)
                      </div>
                      <div className="font-bold tabular-nums text-foreground">
                        <Money value={totalValue} />
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1">
                      Unrealized gain
                    </div>
                    <div className="flex items-center gap-2">
                      <div
                        className={cn(
                          "text-xl font-bold tabular-nums",
                          capitalGrowth >= 0 ? "text-success" : "text-destructive",
                        )}
                      >
                        {capitalGrowth >= 0 ? "+" : ""}
                        <Money value={capitalGrowth} />
                      </div>
                      <div
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                          capitalGrowth >= 0
                            ? "bg-success/15 text-success"
                            : "bg-destructive/15 text-destructive",
                        )}
                      >
                        {capitalGrowth >= 0 ? "+" : ""}
                        {formatPercent(capitalGrowthPct, 1)}
                      </div>
                    </div>
                  </div>
                  {isLoading ? (
                    <Skeleton className="h-[200px] w-full" />
                  ) : (
                    <PortfolioAppreciationChart properties={dashQ.data?.properties ?? []} />
                  )}
                </div>
              </SectionCard>

              <SectionCard
                title="Rental Performance"
                description="Evolution of your rental income over time."
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 border-b border-border/40 pb-4">
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1">
                        Starting Rent
                      </div>
                      <div className="font-bold tabular-nums text-foreground">
                        <Money value={startingRent} />{" "}
                        <span className="text-xs text-muted-foreground font-normal">/mo</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1">
                        Current Rent
                      </div>
                      <div className="font-bold tabular-nums text-foreground">
                        <Money value={currentRent} />{" "}
                        <span className="text-xs text-muted-foreground font-normal">/mo</span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1">
                        Rental Growth
                      </div>
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            "text-xl font-bold tabular-nums",
                            rentalGrowth >= 0 ? "text-success" : "text-destructive",
                          )}
                        >
                          {rentalGrowth >= 0 ? "+" : ""}
                          <Money value={rentalGrowth} />
                        </div>
                        <div
                          className={cn(
                            "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                            rentalGrowth >= 0
                              ? "bg-success/15 text-success"
                              : "bg-destructive/15 text-destructive",
                          )}
                        >
                          {rentalGrowth >= 0 ? "+" : ""}
                          {formatPercent(rentalGrowthPct, 1)}
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1">
                        Rental Status
                      </div>
                      <div className="text-sm font-medium text-foreground mt-1">
                        {rentedPropertiesCount} of {propertiesCount} properties rented
                      </div>
                    </div>
                  </div>
                  {isLoading ? (
                    <Skeleton className="h-[200px] w-full" />
                  ) : (
                    <PortfolioRentHistoryChart properties={dashQ.data?.properties ?? []} />
                  )}
                </div>
              </SectionCard>
            </div>

            {/* NEW SECTION 4: Total Return */}
            <SectionCard
              title="Profit earned"
              description="Only money you actually received, after expenses."
            >
              <div className="flex flex-col md:flex-row items-center gap-4 bg-muted/20 p-6 rounded-2xl border border-border/50">
                <div className="flex-1 text-center md:text-left">
                  <div className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">
                    Rent minus expenses
                  </div>
                  <div className="text-2xl font-bold text-foreground tabular-nums">
                    <Money value={rentalProfitEarned} />
                  </div>
                </div>
                {renovationTotal > 0 && (
                  <>
                    <div className="text-muted-foreground flex items-center justify-center font-bold text-xl">
                      −
                    </div>
                    <div className="flex-1 text-center md:text-left">
                      <div className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">
                        Renovation
                      </div>
                      <div className="text-2xl font-bold text-foreground tabular-nums">
                        <Money value={renovationTotal} />
                      </div>
                    </div>
                  </>
                )}
                <div className="text-muted-foreground flex items-center justify-center font-bold text-xl">
                  =
                </div>
                <div className="flex-[1.5] text-center md:text-right bg-primary/5 rounded-xl p-4 border border-primary/10">
                  <div className="text-xs font-semibold text-primary mb-1 uppercase tracking-wider">
                    Profit earned
                  </div>
                  <div className="text-3xl font-extrabold text-primary tabular-nums">
                    <Money value={totalReturn} />
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Market price is {capitalGrowth >= 0 ? "up" : "down"}{" "}
                <Money value={Math.abs(capitalGrowth)} /> since purchase. This is an estimate, so it
                is shown apart and not added to profit.
              </p>
            </SectionCard>

            {/* Cash Flow Trend */}
            <div className="grid gap-6">
              <SectionCard
                title="Income & Expenses Over Time"
                description="Monthly cash flow evolution across the portfolio."
              >
                {isLoading ? (
                  <Skeleton className="h-[260px] w-full" />
                ) : (
                  <IncomeVsExpenseChart data={trend} />
                )}
              </SectionCard>
            </div>

            {/* Conditional Metrics */}
            <div className="grid gap-6 lg:grid-cols-2">
              {breakdown.length >= 3 ? (
                <SectionCard title="Expense Breakdown" description="Where the money goes.">
                  {isLoading ? (
                    <Skeleton className="h-[260px] w-full" />
                  ) : (
                    <ExpenseBreakdownChart data={breakdown} />
                  )}
                </SectionCard>
              ) : (
                <SectionCard title="Expense Breakdown" description="Where the money goes.">
                  <EmptyState title="No expense distribution data available yet." />
                </SectionCard>
              )}

              {propertiesCount >= 2 && (
                <SectionCard
                  title="Property Comparison"
                  description="Identify your strongest and weakest investments."
                >
                  {isLoading ? (
                    <Skeleton className="h-[300px] w-full" />
                  ) : (
                    <PropertyComparisonChart data={comparison} />
                  )}
                </SectionCard>
              )}
            </div>

            {/* Future Premium Placeholders */}
            <h2 className="text-sm font-semibold tracking-wide text-foreground uppercase mt-12 mb-4 flex items-center gap-2">
              <Sparkles className="size-4 text-primary" /> Future Premium Capabilities
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 opacity-70">
              {[
                "Market Intelligence",
                "Comparable Property Analysis",
                "Inflation Adjusted Returns",
                "Sell / Hold Signals",
                "AI Market Valuation",
              ].map((title, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-border bg-card p-5 relative overflow-hidden group"
                >
                  <div className="absolute inset-0 bg-muted/40 backdrop-blur-[1px] flex items-center justify-center z-10 transition-all group-hover:backdrop-blur-0 group-hover:bg-transparent/0">
                    <div className="flex items-center gap-1.5 bg-background/90 px-3 py-1.5 rounded-full text-xs font-semibold border shadow-sm text-muted-foreground group-hover:opacity-0 transition-opacity">
                      <Lock className="size-3" /> Coming Soon
                    </div>
                  </div>
                  <h3 className="text-sm font-semibold text-foreground mb-2">{title}</h3>
                  <div className="space-y-2">
                    <Skeleton className="h-2 w-full rounded-full" />
                    <Skeleton className="h-2 w-4/5 rounded-full" />
                    <Skeleton className="h-2 w-5/6 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}
