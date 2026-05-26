import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Plus,
  Building2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Sparkles,
  Heart,
  PiggyBank,
  ArrowRight,
  Settings2,
} from "lucide-react";

import { TopBar } from "@/components/app/TopBar";
import { KpiCard } from "@/components/app/KpiCard";
import { SectionCard } from "@/components/app/SectionCard";
import { Money } from "@/components/app/Money";
import { EmptyState } from "@/components/app/EmptyState";
import { PropertyCard } from "@/components/app/PropertyCard";
import { ProfitTrendChart } from "@/components/app/charts/ProfitTrendChart";
import { IncomeVsExpenseChart } from "@/components/app/charts/IncomeVsExpenseChart";
import { OnboardingHero } from "@/components/app/OnboardingHero";
import { VerifyEmailBanner } from "@/components/app/VerifyEmailBanner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { getDashboard, type DashboardData } from "@/services/dashboard";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Profito" }] }),
  component: DashboardPage,
});

type Health = {
  score: number; // 0-100
  tone: "great" | "good" | "watch" | "low";
  headline: string;
  body: string;
};

function getHealth(d: DashboardData | undefined): Health {
  if (!d || d.properties.length === 0) {
    return {
      score: 0,
      tone: "low",
      headline: "Let's get started",
      body: "Add your first property and we'll guide you from there.",
    };
  }
  const cf = d.netCashFlow;
  const inc = d.monthlyIncome || 1;
  const ratio = cf / inc; // profit margin
  if (cf > 0 && ratio >= 0.4)
    return {
      score: Math.min(100, 70 + Math.round(ratio * 50)),
      tone: "great",
      headline: "Your portfolio is doing great",
      body: "You're earning more than you spend, with healthy margins.",
    };
  if (cf > 0)
    return {
      score: 55 + Math.round(ratio * 40),
      tone: "good",
      headline: "Your portfolio is healthy",
      body: "Income covers expenses comfortably this month.",
    };
  if (cf === 0)
    return {
      score: 45,
      tone: "watch",
      headline: "You're breaking even",
      body: "Income matches expenses — small changes could lift you into profit.",
    };
  return {
    score: Math.max(10, 40 + Math.round(ratio * 30)),
    tone: "low",
    headline: "Watch your spending",
    body: "Expenses are outpacing income right now. Let's see where it's going.",
  };
}

function HealthCard({ health, loading }: { health: Health; loading: boolean }) {
  const toneStyles: Record<Health["tone"], string> = {
    great: "from-emerald-500/20 via-emerald-500/5 to-transparent",
    good: "from-sky-500/20 via-sky-500/5 to-transparent",
    watch: "from-amber-500/20 via-amber-500/5 to-transparent",
    low: "from-rose-500/20 via-rose-500/5 to-transparent",
  };
  const ringColor: Record<Health["tone"], string> = {
    great: "text-emerald-500",
    good: "text-sky-500",
    watch: "text-amber-500",
    low: "text-rose-500",
  };

  if (loading) return <Skeleton className="h-44 w-full rounded-2xl" />;

  const circumference = 2 * Math.PI * 28;
  const dash = (health.score / 100) * circumference;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 sm:p-6",
        toneStyles[health.tone],
      )}
    >
      <div className="flex items-start gap-4">
        <div className="relative shrink-0">
          <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
            <circle
              cx="32"
              cy="32"
              r="28"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-muted/40"
            />
            <circle
              cx="32"
              cy="32"
              r="28"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference}`}
              className={cn("transition-all", ringColor[health.tone])}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums">
            {health.score}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Heart className="size-3.5" /> Portfolio health
          </div>
          <h2 className="mt-1 text-xl font-semibold leading-tight sm:text-2xl">
            {health.headline}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{health.body}</p>
        </div>
      </div>
    </div>
  );
}

function StoryCard({
  icon,
  title,
  value,
  story,
  trend,
}: {
  icon: React.ReactNode;
  title: string;
  value: React.ReactNode;
  story: string;
  trend?: "up" | "down" | "flat";
}) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {icon}
        {title}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <div className="text-2xl font-semibold">{value}</div>
        {trend === "up" && <TrendingUp className="size-4 text-emerald-500" />}
        {trend === "down" && <TrendingDown className="size-4 text-rose-500" />}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{story}</p>
    </div>
  );
}

function DashboardPage() {
  const [advanced, setAdvanced] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  const health = getHealth(data);
  const topProperties = (data?.byProperty ?? []).slice(0, 3);

  const cf = data?.netCashFlow ?? 0;
  const inc = data?.monthlyIncome ?? 0;
  const exp = data?.monthlyExpenses ?? 0;
  const yearlyProfit = cf * 12;

  return (
    <>
      <TopBar
        title="Your Portfolio"
        description="A simple look at how your investments are doing."
        action={
          <Button asChild size="sm">
            <Link to="/properties">
              <Plus className="size-4" /> Add property
            </Link>
          </Button>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <VerifyEmailBanner />
        {!isLoading && (data?.properties.length ?? 0) === 0 && <OnboardingHero />}

        {/* Hero: health summary */}
        <HealthCard health={health} loading={isLoading} />

        {/* Plain-language story cards */}
        <section className="grid gap-3 sm:gap-4 md:grid-cols-3">
          <StoryCard
            icon={<PiggyBank className="size-3.5" />}
            title="Monthly profit"
            value={<Money value={cf} signed />}
            trend={cf > 0 ? "up" : cf < 0 ? "down" : "flat"}
            story={
              cf > 0
                ? `You keep about ${formatPercent(inc ? (cf / inc) * 100 : 0, 0)} of what comes in.`
                : cf < 0
                  ? "Your costs are higher than your income this month."
                  : "Income and expenses are roughly equal."
            }
          />
          <StoryCard
            icon={<TrendingUp className="size-3.5" />}
            title="Yearly outlook"
            value={<Money value={yearlyProfit} signed />}
            story={
              yearlyProfit > 0
                ? "If this month repeats, that's your year-end profit."
                : "Projection based on this month's pace."
            }
          />
          <StoryCard
            icon={<Wallet className="size-3.5" />}
            title="What you own"
            value={<Money value={data?.totalValue ?? 0} />}
            story={`${data?.properties.length ?? 0} ${
              (data?.properties.length ?? 0) === 1 ? "property" : "properties"
            } in your portfolio.`}
          />
        </section>

        {/* Where money goes — simple split */}
        {(inc > 0 || exp > 0) && (
          <SectionCard
            title="Where your money goes"
            description="A quick look at this month."
          >
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Money coming in</span>
                  <Money value={inc} className="font-medium" />
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${Math.min(100, (inc / Math.max(inc, exp, 1)) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Money going out</span>
                  <Money value={exp} className="font-medium" />
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-rose-500 transition-all"
                    style={{ width: `${Math.min(100, (exp / Math.max(inc, exp, 1)) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span className="font-medium">You keep</span>
                <Money value={cf} signed className="font-semibold" />
              </div>
            </div>
          </SectionCard>
        )}

        {/* Properties */}
        <SectionCard
          title="Your properties"
          description={
            data?.properties.length ? "Top ones from your portfolio." : undefined
          }
          action={
            data?.properties.length ? (
              <Button asChild variant="ghost" size="sm">
                <Link to="/properties">
                  See all <ArrowRight className="size-4" />
                </Link>
              </Button>
            ) : null
          }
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
              description="Add your first property — we'll guide you through it."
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

        {/* Advanced toggle */}
        <div className="flex items-center justify-between rounded-2xl border bg-muted/30 p-4">
          <div className="flex items-start gap-3">
            <Settings2 className="mt-0.5 size-4 text-muted-foreground" />
            <div>
              <Label htmlFor="advanced-mode" className="text-sm font-medium">
                Advanced analytics
              </Label>
              <p className="text-xs text-muted-foreground">
                Show charts, ROI, cap rate and detailed numbers.
              </p>
            </div>
          </div>
          <Switch id="advanced-mode" checked={advanced} onCheckedChange={setAdvanced} />
        </div>

        {/* Advanced section (hidden by default) */}
        {advanced && (
          <>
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

              <SectionCard title="Income vs Expenses" description="Monthly comparison.">
                {isLoading ? (
                  <Skeleton className="h-[260px] w-full" />
                ) : (
                  <IncomeVsExpenseChart data={data?.trend ?? []} />
                )}
              </SectionCard>
            </div>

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
                  <Sparkles className="size-5 text-muted-foreground" />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Projection based on the current month's net cash flow.
                </p>
              </SectionCard>
            </div>
          </>
        )}
      </main>
    </>
  );
}
