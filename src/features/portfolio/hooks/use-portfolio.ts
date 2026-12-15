import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getDashboard } from "@/features/dashboard/services/dashboard";
import { summarizePortfolio } from "../services/portfolio";

/** Shares the dashboard query, so the sidebar and the overview never disagree. */
export function usePortfolio() {
  const query = useQuery({ queryKey: ["dashboard"], queryFn: getDashboard });
  const summary = useMemo(() => summarizePortfolio(query.data), [query.data]);
  return { ...query, summary };
}
