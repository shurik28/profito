// Investment Health Score — deterministic, simple, trustworthy.
// Future versions may incorporate market data; keep this pure for now.

import type { Property } from "@/features/properties/services/properties";

export type HealthLabel = "strong" | "stable" | "moderate" | "attention";

export type HealthInput = {
  property: Pick<
    Property,
    | "purchase_price"
    | "renovation_cost"
    | "current_value"
    | "estimated_value"
    | "estimated_monthly_rent"
    | "property_type"
    | "area_sqm"
    | "rooms"
    | "renovation_level"
    | "city"
    | "country"
    | "photos"
    | "photo_url"
    | "purchase_date"
  >;
  monthlyIncome: number;
  monthlyExpenses: number;
  hasRecentIncome: boolean; // income recorded in last 90 days
  expenseEntriesCount: number;
  /** Total invested including investment expenses; defaults to price + renovation. */
  invested?: number;
};

export type HealthResult = {
  score: number; // 0..100
  label: HealthLabel;
  signals: { label: string; ok: boolean }[];
};

const COMPLETENESS_FIELDS: (keyof HealthInput["property"])[] = [
  "property_type",
  "area_sqm",
  "rooms",
  "renovation_level",
  "city",
  "purchase_date",
  "estimated_value",
];

export function dataCompletenessPct(property: HealthInput["property"]): number {
  const total = COMPLETENESS_FIELDS.length + 1; // +1 for at least one photo
  let filled = 0;
  for (const f of COMPLETENESS_FIELDS) {
    const v = property[f];
    if (v !== null && v !== undefined && v !== "") filled++;
  }
  const photos = property.photos ?? [];
  if (photos.length > 0 || property.photo_url) filled++;
  return Math.round((filled / total) * 100);
}

export function missingFields(property: HealthInput["property"]): string[] {
  const missing: string[] = [];
  for (const f of COMPLETENESS_FIELDS) {
    const v = property[f];
    if (v === null || v === undefined || v === "") missing.push(String(f));
  }
  if ((property.photos ?? []).length === 0 && !property.photo_url) {
    missing.push("photos");
  }
  return missing;
}

export function computeHealth(input: HealthInput): HealthResult {
  const { property, monthlyIncome, monthlyExpenses, hasRecentIncome, expenseEntriesCount } = input;
  const annualCF = (monthlyIncome - monthlyExpenses) * 12;
  const invested =
    input.invested ?? Number(property.purchase_price ?? 0) + Number(property.renovation_cost ?? 0);
  const roi = invested > 0 ? (annualCF / invested) * 100 : 0;
  const completeness = dataCompletenessPct(property);

  const signals = [
    { label: "Positive cash flow", ok: annualCF > 0 },
    { label: "ROI ≥ 6%", ok: roi >= 6 },
    { label: "Income recorded recently", ok: hasRecentIncome },
    { label: "Expenses tracked", ok: expenseEntriesCount >= 3 },
    { label: "Property details complete", ok: completeness >= 70 },
  ];

  let score = 0;
  if (signals[0].ok) score += 30;
  if (signals[1].ok) score += 25;
  if (signals[2].ok) score += 20;
  if (signals[3].ok) score += 15;
  if (signals[4].ok) score += 10;

  const label: HealthLabel =
    score >= 80 ? "strong" : score >= 60 ? "stable" : score >= 40 ? "moderate" : "attention";

  return { score, label, signals };
}

export function healthLabelText(l: HealthLabel): string {
  switch (l) {
    case "strong":
      return "Strong";
    case "stable":
      return "Stable";
    case "moderate":
      return "Moderate";
    case "attention":
      return "Needs Attention";
  }
}
