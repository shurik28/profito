import {
  LayoutDashboard,
  Receipt,
  LineChart,
  Calculator,
  Settings,
  Scale,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { TranslationKey } from "@/shared/i18n";
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";

export type NavItem = { url: string; icon: LucideIcon; key: TranslationKey };

// Order mirrors the sidebar: overview, (assets group), then the rest.
export const OVERVIEW_ITEM: NavItem = {
  url: "/dashboard",
  icon: LayoutDashboard,
  key: "nav.overview",
};
// Tenants live inside Real estate in the sidebar.
export const TENANTS_ITEM: NavItem = { url: "/tenants", icon: Users, key: "nav.tenants" };
export const MAIN_ITEMS: NavItem[] = [
  { url: "/liabilities", icon: Scale, key: "nav.liabilities" },
  { url: "/expenses", icon: Receipt, key: "nav.cashflow" },
  { url: "/analytics", icon: LineChart, key: "nav.analytics" },
  { url: "/calculator", icon: Calculator, key: "nav.calculator" },
  { url: "/settings", icon: Settings, key: "nav.settings" },
];

/** Flat list used by the search palette and the mobile tab bar. */
export const NAV_ITEMS: NavItem[] = [
  OVERVIEW_ITEM,
  ...ASSET_CATEGORIES.map((c) => ({ url: c.url, icon: c.icon, key: c.labelKey })),
  TENANTS_ITEM,
  ...MAIN_ITEMS,
];
