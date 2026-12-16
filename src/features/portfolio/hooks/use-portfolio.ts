import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getDashboard } from "@/features/dashboard/services/dashboard";
import { getAssetTotals } from "@/features/assets/services/assets";
import { summarizePortfolio } from "../services/portfolio";

/** Shares the dashboard query, so the sidebar and the overview never disagree. */
export function usePortfolio() {
  const query = useQuery({ queryKey: ["dashboard"], queryFn: getDashboard });
  const assets = useQuery({ queryKey: ["asset-totals"], queryFn: getAssetTotals });
  const summary = useMemo(
    () => summarizePortfolio(query.data, assets.data),
    [query.data, assets.data],
  );
  return { ...query, summary };
}
