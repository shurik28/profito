import { useState } from "react";
import { Money } from "@/components/shared/Money";
import { SectionCard } from "@/components/shared/SectionCard";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { GrowthPeriod } from "@/features/analytics/logic/growth";
import { useTranslation } from "@/shared/i18n";
import { formatPercent } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { useGrowth } from "../hooks/use-growth";
import type { CategoryGrowth } from "../services/growth";
import type { AssetCategoryId } from "../categories";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm">
      <span className="min-w-0 text-muted-foreground">{label}</span>
      <span className="shrink-0 whitespace-nowrap text-right font-medium">{children}</span>
    </div>
  );
}

function GainFigure({ g }: { g: CategoryGrowth }) {
  const tone = g.gain > 0 ? "text-success" : g.gain < 0 ? "text-destructive" : "";
  return (
    <span className={cn("flex flex-wrap items-baseline gap-x-2 tabular-nums", tone)}>
      <span className="whitespace-nowrap">
        <Money value={g.gain} signed />
      </span>
      {g.returnPct != null && (
        <span className="whitespace-nowrap text-sm font-medium">
          {g.returnPct > 0 ? "+" : ""}
          {formatPercent(g.returnPct, 1)}
        </span>
      )}
    </span>
  );
}

function PeriodTabs({
  period,
  onChange,
}: {
  period: GrowthPeriod;
  onChange: (p: GrowthPeriod) => void;
}) {
  const { t } = useTranslation();
  return (
    <Tabs value={period} onValueChange={(v) => onChange(v as GrowthPeriod)}>
      <TabsList className="h-7 rounded-lg">
        <TabsTrigger value="month">{t("growth.month")}</TabsTrigger>
        <TabsTrigger value="year">{t("growth.year")}</TabsTrigger>
        <TabsTrigger value="all">{t("growth.all")}</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

/**
 * Compact "how much did I earn" tile. It follows the KpiCard layout (label, big figure, small
 * line) so the figures line up with the neighbouring tiles.
 */
export function GrowthCard({
  category,
  className,
}: {
  category?: AssetCategoryId;
  className?: string;
}) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<GrowthPeriod>("all");
  const { data } = useGrowth(period);
  const g = data ? (category ? data.byCategory[category] : data.total) : null;
  const hasData = g && (g.contributed > 0 || g.value > 0);

  return (
    <div
      title={t("growth.note")}
      className={cn("surface-card animate-rise rounded-card p-5", className)}
    >
      <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        {t("growth.title")}
      </div>
      <div className="mt-3 min-w-0 text-[clamp(1.375rem,6.2vw,1.875rem)] leading-tight font-semibold tracking-tight tabular-nums sm:text-3xl">
        {!g ? (
          <div className="h-9 w-32 animate-pulse rounded-lg bg-muted/50" />
        ) : hasData ? (
          <GainFigure g={g} />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </div>
      <div className="mt-2 flex min-w-0 items-center text-xs text-muted-foreground">
        <PeriodTabs period={period} onChange={setPeriod} />
      </div>
    </div>
  );
}

/** Full breakdown for the analytics page. */
export function GrowthDetails() {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<GrowthPeriod>("all");
  const { data } = useGrowth(period);
  const g = data?.total;
  if (!data || !g || (g.contributed <= 0 && g.value <= 0)) return null;
  return (
    <SectionCard
      title={t("growth.title")}
      description={t("growth.subtitle")}
      action={<PeriodTabs period={period} onChange={setPeriod} />}
    >
      <GainFigure g={g} />
      <div className="mt-3 divide-y rounded-xl bg-muted/30 px-4">
        <Row label={t("growth.contributed")}>
          <Money value={g.contributed} />
        </Row>
        <Row label={t("growth.valueChange")}>
          <Money value={g.valueChange} signed />
        </Row>
        <Row label={t("growth.estimatedChange")}>
          <Money value={g.estimatedChange} signed />
        </Row>
        <Row label={t("growth.income")}>
          <Money value={g.income} signed />
        </Row>
        <Row label={t("growth.expenses")}>
          <Money value={-g.expenses} signed />
        </Row>
        <Row label={t("growth.rent")}>
          <Money value={data.rentEarned} signed />
        </Row>
        <Row label={t("growth.interest")}>
          <Money value={data.depositInterest} signed />
        </Row>
        <Row label={t("growth.valueNow")}>
          <Money value={g.value} />
        </Row>
        {g.yearlyPct != null && (
          <Row label={t("growth.yearly")}>{formatPercent(g.yearlyPct, 1)}</Row>
        )}
      </div>
    </SectionCard>
  );
}
