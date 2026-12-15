import {
  Bitcoin,
  Building2,
  Landmark,
  PiggyBank,
  Wallet,
  Shapes,
  type LucideIcon,
} from "lucide-react";
import type { TranslationKey } from "@/shared/i18n";

export type AssetCategoryId =
  | "real_estate"
  | "crypto"
  | "deposits"
  | "financial"
  | "cash"
  | "other";

export type AssetCategory = {
  id: AssetCategoryId;
  icon: LucideIcon;
  labelKey: TranslationKey;
  /** CSS colour used for the dot, donut slice and card accent. */
  color: string;
  /** Where the category page lives. Real estate keeps its existing pages. */
  url: string;
};

// Asset types planned in docs/ARCHITECTURE_BLUEPRINT.md, plus crypto and deposits as their own
// categories (not in the blueprint yet: the asset registry needs matching types).
export const ASSET_CATEGORIES: AssetCategory[] = [
  {
    id: "real_estate",
    icon: Building2,
    labelKey: "cat.real_estate",
    color: "var(--primary)",
    url: "/properties",
  },
  {
    id: "crypto",
    icon: Bitcoin,
    labelKey: "cat.crypto",
    color: "oklch(0.72 0.15 70)",
    url: "/assets/crypto",
  },
  {
    id: "deposits",
    icon: PiggyBank,
    labelKey: "cat.deposits",
    color: "oklch(0.68 0.12 235)",
    url: "/assets/deposits",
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
