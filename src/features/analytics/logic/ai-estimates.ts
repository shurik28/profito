// Placeholder for future AI-powered market intelligence.
// These helpers intentionally return null today — UI must handle the
// "not available yet" case gracefully and surface premium teaser copy.
//
// TODO: integrate Lovable AI Gateway + local market data sources.

import type { Property } from "@/features/properties/services/properties";

export type ValueEstimate = {
  amount: number;
  confidence: "low" | "medium" | "high";
  source: string;
} | null;

export function estimateMarketValue(_property: Property): ValueEstimate {
  return null;
}

export function estimateMarketRent(_property: Property): ValueEstimate {
  return null;
}
