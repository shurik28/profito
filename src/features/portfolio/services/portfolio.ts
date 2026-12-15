import type { DashboardData } from "@/features/dashboard/services/dashboard";
import type { getAssetTotals } from "@/features/assets/services/assets";
import { ASSET_CATEGORIES, type AssetCategoryId } from "../categories";

export type CategorySummary = {
  id: AssetCategoryId;
  count: number;
  value: number;
  /** Share of total asset value, 0..1. */
  share: number;
  monthlyCashFlow: number;
};

export type PortfolioSummary = {
  totalValue: number;
  monthlyCashFlow: number;
  categories: CategorySummary[];
};

type AssetTotals = Awaited<ReturnType<typeof getAssetTotals>>;

/**
 * Builds the portfolio view: real estate comes from the dashboard data, every other
 * category from the asset registry (already converted to USD).
 */
export function summarizePortfolio(
  data: DashboardData | undefined,
  assets?: AssetTotals,
): PortfolioSummary {
  const realEstateValue = data?.totalValue ?? 0;
  const totalValue =
    realEstateValue + (assets ? Object.values(assets).reduce((s, a) => s + a.valueUsd, 0) : 0);

  const categories = ASSET_CATEGORIES.map<CategorySummary>((c) => {
    if (c.id === "real_estate") {
      return {
        id: c.id,
        count: data?.properties.length ?? 0,
        value: realEstateValue,
        share: totalValue > 0 ? realEstateValue / totalValue : 0,
        monthlyCashFlow: data?.netCashFlow ?? 0,
      };
    }
    const own = assets?.[c.id as keyof AssetTotals];
    const value = own?.valueUsd ?? 0;
    return {
      id: c.id,
      count: own?.count ?? 0,
      value,
      share: totalValue > 0 ? value / totalValue : 0,
      monthlyCashFlow: 0,
    };
  });

  return { totalValue, monthlyCashFlow: data?.netCashFlow ?? 0, categories };
}
