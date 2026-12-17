import { useQuery } from "@tanstack/react-query";
import type { GrowthPeriod } from "@/features/analytics/logic/growth";
import { getPortfolioGrowth } from "../services/growth";

export function useGrowth(period: GrowthPeriod) {
  return useQuery({
    queryKey: ["portfolio-growth", period],
    queryFn: () => getPortfolioGrowth(period),
    staleTime: 60_000,
  });
}
