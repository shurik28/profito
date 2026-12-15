import type { DashboardData } from "@/features/dashboard/services/dashboard";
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

/**
 * Builds the portfolio view from what exists today. Only real estate has data;
 * other categories are returned empty until the asset registry lands.
 */
export function summarizePortfolio(data: DashboardData | undefined): PortfolioSummary {
  const realEstateValue = data?.totalValue ?? 0;
  const totalValue = realEstateValue;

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
    return { id: c.id, count: 0, value: 0, share: 0, monthlyCashFlow: 0 };
  });

  return { totalValue, monthlyCashFlow: data?.netCashFlow ?? 0, categories };
}
