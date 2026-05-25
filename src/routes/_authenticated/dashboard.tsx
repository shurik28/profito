import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Building2, TrendingUp, Wallet } from "lucide-react";

import { TopBar } from "@/components/app/TopBar";
import { KpiCard } from "@/components/app/KpiCard";
import { SectionCard } from "@/components/app/SectionCard";
import { Money } from "@/components/app/Money";
import { EmptyState } from "@/components/app/EmptyState";
import { PropertyCard } from "@/components/app/PropertyCard";
import { ProfitTrendChart } from "@/components/app/charts/ProfitTrendChart";
import { IncomeVsExpenseChart } from "@/components/app/charts/IncomeVsExpenseChart";
import { OnboardingHero } from "@/components/app/OnboardingHero";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getDashboard } from "@/services/dashboard";
import { formatPercent } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Rentiva" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  const topProperties = (data?.byProperty ?? []).slice(0, 3);

  return (
    <>
      <TopBar
        title="Portfolio Overview"
        description="Live cash flow, ROI and occupancy across every property."
        action={
          <Button asChild size="sm">
            <Link to="/properties">
              <Plus className="size-4" /> New property
            </Link>
          </Button>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {!isLoading && (data?.properties.length ?? 0) === 0 && <OnboardingHero />}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
          <KpiCard
            label="Portfolio Value"
            loading={isLoading}
            value={<Money value={data?.totalValue ?? 0} />}
            hint={`${data?.properties.length ?? 0} properties`}
            className="col-span-2"
          />
          <KpiCard
            label="Monthly Income"
            loading={isLoading}
            value={<Money value={data?.monthlyIncome ?? 0} />}
          />
          <KpiCard
            label="Monthly Expenses"
            loading={isLoading}
            value={<Money value={data?.monthlyExpenses ?? 0} />}
          />
          <KpiCard
            label="Net Cash Flow"
            loading={isLoading}
            value={<Money value={data?.netCashFlow ?? 0} signed />}
          />
          <KpiCard
            label="Portfolio ROI"
            loading={isLoading}
            value={formatPercent(data?.roi ?? 0, 1)}
            hint={`Occupancy ${formatPercent(data?.occupancyPct ?? 0, 0)}`}
          />
        </section>

        <div className="grid gap-4 lg:grid-cols-3">
          <SectionCard
            title="Profit Performance"
            description="Net profit across the last 12 months."
            className="lg:col-span-2"
          >
            {isLoading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : (
              <ProfitTrendChart data={data?.trend ?? []} />
            )}
          </SectionCard>

          <SectionCard
            title="Income vs Expenses"
            description="Monthly comparison."
          >
            {isLoading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : (
              <IncomeVsExpenseChart data={data?.trend ?? []} />
            )}
          </SectionCard>
        </div>

        <SectionCard
          title="Active Properties"
          description={
            data?.properties.length
              ? `Top performers from your portfolio.`
              : undefined
          }
          action={
            data?.properties.length ? (
              <Button asChild variant="ghost" size="sm">
                <Link to="/properties">View all</Link>
              </Button>
            ) : null
          }
          bodyClassName={data?.properties.length ? "p-5" : "p-5"}
        >
          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-64 w-full rounded-2xl" />
              ))}
            </div>
          ) : topProperties.length === 0 ? (
            <EmptyState
              icon={<Building2 className="size-5" />}
              title="No properties yet"
              description="Add your first property to start tracking cash flow, ROI and occupancy."
              action={
                <Button asChild size="sm">
                  <Link to="/properties">
                    <Plus className="size-4" /> Add property
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {topProperties.map((stat) => (
                <PropertyCard key={stat.property.id} stat={stat} />
              ))}
            </div>
          )}
        </SectionCard>

        <div className="grid gap-4 sm:grid-cols-2">
          <SectionCard title="Total Invested">
            <div className="flex items-end justify-between">
              <Money value={data?.totalInvested ?? 0} className="text-2xl font-semibold" />
              <Wallet className="size-5 text-muted-foreground" />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Combined purchase price and renovation across the portfolio.
            </p>
          </SectionCard>
          <SectionCard title="Annualised Cash Flow">
            <div className="flex items-end justify-between">
              <Money
                value={(data?.netCashFlow ?? 0) * 12}
                signed
                className="text-2xl font-semibold"
              />
              <TrendingUp className="size-5 text-muted-foreground" />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Projection based on the current month's net cash flow.
            </p>
          </SectionCard>
        </div>
      </main>
    </>
  );
}
