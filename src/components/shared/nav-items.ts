import {
  LayoutDashboard,
  Building2,
  Receipt,
  LineChart,
  Calculator,
  Settings,
  Users,
} from "lucide-react";
import type { TranslationKey } from "@/shared/i18n";

export const NAV_ITEMS: { url: string; icon: typeof LayoutDashboard; key: TranslationKey }[] = [
  { url: "/dashboard", icon: LayoutDashboard, key: "nav.dashboard" },
  { url: "/properties", icon: Building2, key: "nav.properties" },
  { url: "/tenants", icon: Users, key: "nav.tenants" },
  { url: "/expenses", icon: Receipt, key: "nav.expenses" },
  { url: "/analytics", icon: LineChart, key: "nav.analytics" },
  { url: "/calculator", icon: Calculator, key: "nav.calculator" },
  { url: "/settings", icon: Settings, key: "nav.settings" },
];
