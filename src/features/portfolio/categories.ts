import { Building2, Landmark, Wallet, Shapes, type LucideIcon } from "lucide-react";
import type { TranslationKey } from "@/shared/i18n";

export type AssetCategoryId = "real_estate" | "financial" | "cash" | "other";

export type AssetCategory = {
  id: AssetCategoryId;
  icon: LucideIcon;
  labelKey: TranslationKey;
  /** CSS colour used for the dot, donut slice and card accent. */
  color: string;
  /** Where the category page lives. Real estate keeps its existing pages. */
  url: string;
};

// Mirrors the asset types planned in docs/ARCHITECTURE_BLUEPRINT.md.
export const ASSET_CATEGORIES: AssetCategory[] = [
  {
    id: "real_estate",
    icon: Building2,
    labelKey: "cat.real_estate",
    color: "var(--primary)",
    url: "/properties",
  },
  {
    id: "financial",
    icon: Landmark,
    labelKey: "cat.financial",
    color: "var(--royal)",
    url: "/assets/financial",
  },
  { id: "cash", icon: Wallet, labelKey: "cat.cash", color: "var(--teal)", url: "/assets/cash" },
  { id: "other", icon: Shapes, labelKey: "cat.other", color: "var(--navy)", url: "/assets/other" },
];

export function isCategoryId(v: string): v is AssetCategoryId {
  return ASSET_CATEGORIES.some((c) => c.id === v);
}
