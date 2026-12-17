import { useQuery } from "@tanstack/react-query";
import { getAssetTotals } from "@/features/assets/services/assets";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { SectionCard } from "@/components/shared/SectionCard";
import { BalanceToggle } from "@/components/shared/BalanceToggle";
import { AnimatedMoney } from "@/components/shared/AnimatedMoney";
import { ProfitTrendChart } from "@/features/analytics/components/charts/ProfitTrendChart";
import type { DashboardData } from "@/features/dashboard/services/dashboard";
import { useTranslation } from "@/shared/i18n";
import { ASSET_CATEGORIES } from "../categories";
import { summarizePortfolio } from "../services/portfolio";
import { SortableGrid } from "@/components/shared/SortableGrid";
import { AllocationDonut } from "./AllocationDonut";
import { CategoryCard } from "./CategoryCard";
import { GrowthCard } from "./GrowthCard";

/** Global view across every asset category. */
export function PortfolioOverview({ data }: { data: DashboardData }) {
  const { t } = useTranslation();
  // Every category, not only real estate: the registry totals feed the figures and the donut.
  const assets = useQuery({ queryKey: ["asset-totals"], queryFn: getAssetTotals });
  const summary = summarizePortfolio(data, assets.data);

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <KpiCard
          tone="navy"
          label={t("dash.totalAssets")}
          tooltip={t("dash.totalAssetsTooltip")}
          value={
            <span className="inline-flex items-center gap-1.5">
              <AnimatedMoney value={summary.totalValue} />
              <BalanceToggle />
            </span>
          }
          hint={t("cat.assetsAcross", { n: summary.categories.filter((c) => c.count > 0).length })}
        />
        <KpiCard
          tone="teal"
          delay={60}
          label={t("dash.monthlyCashFlow")}
          value={<AnimatedMoney value={summary.monthlyCashFlow} signed />}
          hint={t("dash.allCategories")}
        />
        <GrowthCard className="col-span-2 lg:col-span-1" />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <SectionCard
          className="lg:col-span-3"
          title={t("dash.profit12m")}
          description={t("dash.allCategories")}
        >
          <ProfitTrendChart data={data.trend} />
        </SectionCard>
        <SectionCard
          className="lg:col-span-2"
          title={t("dash.allocation")}
          description={t("dash.byCategory")}
        >
          <AllocationDonut summary={summary} />
        </SectionCard>
      </div>

      <SortableGrid
        storageKey="profito.order.categories"
        className="grid gap-4 sm:grid-cols-2"
        items={ASSET_CATEGORIES}
        renderItem={(c, i) => (
          <CategoryCard
            category={c}
            delay={i * 60}
            summary={summary.categories.find((s) => s.id === c.id)!}
          />
        )}
      />
    </div>
  );
}
