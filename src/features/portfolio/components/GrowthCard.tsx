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
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}

function GainFigure({ g }: { g: CategoryGrowth }) {
  const tone = g.gain > 0 ? "text-success" : g.gain < 0 ? "text-destructive" : "";
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className={cn("text-3xl font-semibold tracking-tight", tone)}>
        <Money value={g.gain} signed />
      </span>
      {g.returnPct != null && (
        <span className={cn("text-sm font-medium", tone)}>
          {g.returnPct > 0 ? "+" : ""}
          {formatPercent(g.returnPct, 1)}
        </span>
      )}
    </div>
  );
}

/** "How much did I earn": whole portfolio, or one category when `category` is given. */
export function GrowthCard({
  category,
  className,
}: {
  category?: AssetCategoryId;
  className?: string;
}) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<GrowthPeriod>("all");
  const [open, setOpen] = useState(false);
  const { data } = useGrowth(period);
  const g = data ? (category ? data.byCategory[category] : data.total) : null;
  const hasData = g && (g.contributed > 0 || g.value > 0);

  return (
    <SectionCard
      className={className}
      title={t("growth.title")}
      description={t("growth.subtitle")}
      action={
        <Tabs value={period} onValueChange={(v) => setPeriod(v as GrowthPeriod)}>
          <TabsList className="h-8 rounded-lg">
            <TabsTrigger value="month">{t("growth.month")}</TabsTrigger>
            <TabsTrigger value="year">{t("growth.year")}</TabsTrigger>
            <TabsTrigger value="all">{t("growth.all")}</TabsTrigger>
          </TabsList>
        </Tabs>
      }
    >
      {!g ? (
        <div className="h-16 animate-pulse rounded-xl bg-muted/50" />
      ) : !hasData ? (
        <p className="text-sm text-muted-foreground">{t("growth.empty")}</p>
      ) : (
        <div className="space-y-3">
          <GainFigure g={g} />
          <p className="text-xs text-muted-foreground">{t("growth.note")}</p>
          {(!category || category === "real_estate") && data && data.rentEarned > 0 && (
            <Row label={t("growth.rent")}>
              <Money value={data.rentEarned} signed />
            </Row>
          )}
          {(!category || category === "deposits") && data && data.depositInterest > 0 && (
            <Row label={t("growth.interest")}>
              <Money value={data.depositInterest} signed />
            </Row>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="text-xs font-medium text-primary hover:underline"
          >
            {open ? t("growth.hide") : t("growth.details")}
          </button>
          {open && (
            <div className="divide-y rounded-xl bg-muted/30 px-4">
              <Row label={t("growth.contributed")}>
                <Money value={g.contributed} />
              </Row>
              <Row label={t("growth.valueChange")}>
                <Money value={g.valueChange} signed />
              </Row>
              <Row label={t("growth.income")}>
                <Money value={g.income} signed />
              </Row>
              <Row label={t("growth.expenses")}>
                <Money value={-g.expenses} signed />
              </Row>
              <Row label={t("growth.valueNow")}>
                <Money value={g.value} />
              </Row>
              {g.yearlyPct != null && (
                <Row label={t("growth.yearly")}>{formatPercent(g.yearlyPct, 1)}</Row>
              )}
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}
