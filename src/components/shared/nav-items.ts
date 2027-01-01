import {
  LayoutDashboard,
  Receipt,
  LineChart,
  History,
  Calculator,
  Settings,
  Users,
  Target,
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
// Cash flow and analytics are tabs inside Real estate; they stay searchable via NAV_ITEMS.
export const REAL_ESTATE_TABS: NavItem[] = [
  TENANTS_ITEM,
  { url: "/expenses", icon: Receipt, key: "nav.cashflow" },
  { url: "/properties/analytics", icon: LineChart, key: "re.tab.analytics" },
];
export const MAIN_ITEMS: NavItem[] = [
  { url: "/analytics", icon: LineChart, key: "nav.analytics" },
  { url: "/planning", icon: Target, key: "nav.planning" },
  { url: "/history", icon: History, key: "nav.history" },
  { url: "/calculator", icon: Calculator, key: "nav.calculator" },
  { url: "/settings", icon: Settings, key: "nav.settings" },
];

/** Flat list used by the search palette and the mobile tab bar. */
export const NAV_ITEMS: NavItem[] = [
  OVERVIEW_ITEM,
  ...ASSET_CATEGORIES.map((c) => ({ url: c.url, icon: c.icon, key: c.labelKey })),
  ...REAL_ESTATE_TABS,
  ...MAIN_ITEMS,
];
