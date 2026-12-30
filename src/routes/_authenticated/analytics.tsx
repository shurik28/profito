import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LineChart } from "lucide-react";

import { TopBar } from "@/components/shared/TopBar";
import { SectionCard } from "@/components/shared/SectionCard";
import { Money } from "@/components/shared/Money";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { WorthKnowing } from "@/features/analytics/components/portfolio/WorthKnowing";
import { PortfolioValueChart } from "@/features/analytics/components/portfolio/PortfolioValueChart";
import { getPortfolioHistory } from "@/features/analytics/services/portfolio-analytics";
import type { GrowthPeriod } from "@/features/analytics/logic/growth";
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";
import { AllocationDonut } from "@/features/portfolio/components/AllocationDonut";
import { useGrowth } from "@/features/portfolio/hooks/use-growth";
import { usePortfolio } from "@/features/portfolio/hooks/use-portfolio";
import { useTranslation } from "@/shared/i18n";
import { formatPercent } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({ meta: [{ title: "Analytics — Profito" }] }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<GrowthPeriod>("year");
  const { summary, isLoading: portfolioLoading } = usePortfolio();
  const growthQ = useGrowth(period);
  const historyQ = useQuery({
    queryKey: ["portfolio-history", period],
    queryFn: () => getPortfolioHistory(period),
    staleTime: 60_000,
  });

  const total = growthQ.data?.total;
  const empty = !portfolioLoading && summary.totalValue <= 0;
  const gainTone =
    total && total.gain > 0 ? "text-success" : total && total.gain < 0 ? "text-destructive" : "";

  return (
    <>
      <TopBar
        title={t("nav.analytics")}
        description={t("an.desc")}
        filters={
          <Tabs value={period} onValueChange={(v) => setPeriod(v as GrowthPeriod)}>
            <TabsList className="grid h-11 w-full grid-cols-3 rounded-xl">
              <TabsTrigger value="month" className="rounded-lg text-[15px]">
                {t("growth.month")}
              </TabsTrigger>
              <TabsTrigger value="year" className="rounded-lg text-[15px]">
                {t("growth.year")}
              </TabsTrigger>
              <TabsTrigger value="all" className="rounded-lg text-[15px]">
                {t("growth.all")}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 pb-10 sm:px-6">
        {empty ? (
          <EmptyState
            icon={<LineChart className="size-5" />}
            title={t("an.emptyTitle")}
            description={t("an.emptyBody")}
          />
        ) : (
          <>
            <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              <KpiCard
                tone="navy"
                className="col-span-2 lg:col-span-1"
                label={t("dash.totalAssets")}
                loading={portfolioLoading}
                value={<Money value={summary.totalValue} />}
                hint={t("cat.assetsAcross", {
                  n: summary.categories.filter((c) => c.count > 0).length,
                })}
              />
              <KpiCard
                delay={60}
                label={t("an.earned")}
                loading={!total}
                value={
                  total ? (
                    <span className={cn("tabular-nums", gainTone)}>
                      <Money value={total.gain} signed />
                    </span>
                  ) : null
                }
                hint={
                  total?.returnPct != null
                    ? `${total.returnPct > 0 ? "+" : ""}${formatPercent(total.returnPct, 1)}`
                    : t("growth.note")
                }
              />
              <KpiCard
                delay={120}
                label={t("growth.contributed")}
                loading={!total}
                value={total ? <Money value={total.contributed} /> : null}
                hint={
                  total ? (
                    <>
                      {t("growth.income")} <Money value={total.income} /> · {t("growth.expenses")}{" "}
                      <Money value={total.expenses} />
                    </>
                  ) : null
                }
              />
            </section>

            <WorthKnowing period={period} />

            <SectionCard title={t("an.valueOverTime")} description={t("an.valueOverTimeHint")}>
              {historyQ.data ? (
                <PortfolioValueChart series={historyQ.data.series} />
              ) : (
                <Skeleton className="h-[260px] w-full rounded-xl" />
              )}
            </SectionCard>

            <div className="grid gap-6 lg:grid-cols-2">
              <SectionCard title={t("dash.allocation")} description={t("an.bySection")}>
                <AllocationDonut summary={summary} />
              </SectionCard>

              <SectionCard title={t("an.earnedBySection")} description={t("growth.note")}>
                <EarnedBySection data={growthQ.data?.byCategory} />
              </SectionCard>
            </div>

            <SectionCard title={t("an.topHoldings")} description={t("an.topHoldingsHint")}>
              <TopHoldings
                holdings={historyQ.data?.holdings.slice(0, 5)}
                total={summary.totalValue}
              />
            </SectionCard>
          </>
        )}
      </main>
    </>
  );
}

function EarnedBySection({
  data,
}: {
  data: NonNullable<ReturnType<typeof useGrowth>["data"]>["byCategory"] | undefined;
}) {
  const { t } = useTranslation();
  if (!data) return <Skeleton className="h-40 w-full rounded-xl" />;
  const rows = ASSET_CATEGORIES.map((c) => ({ meta: c, g: data[c.id] })).filter(
    (r) => r.g && (r.g.value > 0 || r.g.contributed > 0),
  );
  if (rows.length === 0)
    return <p className="text-sm text-muted-foreground">{t("growth.empty")}</p>;
  const max = Math.max(...rows.map((r) => Math.abs(r.g.gain)), 1);
  return (
    <ul className="space-y-4">
      {rows.map(({ meta, g }) => (
        <li key={meta.id}>
          <div className="flex items-center gap-3 text-sm">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: meta.color }}
            />
            <span className="flex-1 font-medium">{t(meta.labelKey)}</span>
            <span
              className={cn(
                "tabular-nums font-medium",
                g.gain > 0 && "text-success",
                g.gain < 0 && "text-destructive",
              )}
            >
              <Money value={g.gain} signed />
              {g.returnPct != null && (
                <span className="ml-2 text-xs">
                  {g.returnPct > 0 ? "+" : ""}
                  {formatPercent(g.returnPct, 1)}
                </span>
              )}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(2, (Math.abs(g.gain) / max) * 100)}%`,
                backgroundColor: g.gain < 0 ? "var(--destructive)" : meta.color,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function TopHoldings({
  holdings,
  total,
}: {
  holdings: Array<{ id: string; name: string; category: string; valueUsd: number }> | undefined;
  total: number;
}) {
  const { t } = useTranslation();
  if (!holdings) return <Skeleton className="h-40 w-full rounded-xl" />;
  if (holdings.length === 0)
    return <p className="text-sm text-muted-foreground">{t("growth.empty")}</p>;
  return (
    <ul className="space-y-4">
      {holdings.map((h) => {
        const meta = ASSET_CATEGORIES.find((c) => c.id === h.category);
        const share = total > 0 ? (h.valueUsd / total) * 100 : 0;
        return (
          <li key={h.id}>
            <div className="flex items-center gap-3 text-sm">
              {meta && (
                <span
                  className="grid size-8 shrink-0 place-items-center rounded-xl bg-muted"
                  style={{ color: meta.color }}
                >
                  <meta.icon className="size-4" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{h.name}</div>
                {meta && <div className="text-xs text-muted-foreground">{t(meta.labelKey)}</div>}
              </div>
              <div className="text-right">
                <div className="font-medium tabular-nums">
                  <Money value={h.valueUsd} />
                </div>
                <div className="text-xs text-muted-foreground tabular-nums">
                  {formatPercent(share, 0)}
                </div>
              </div>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.max(2, share)}%`, backgroundColor: meta?.color }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
