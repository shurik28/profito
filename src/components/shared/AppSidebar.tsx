import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Building2,
  Receipt,
  LineChart,
  Calculator,
  Settings,
  Users,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Logo } from "./Logo";
import { useTranslation, type TranslationKey } from "@/shared/i18n";

const items: { url: string; icon: typeof LayoutDashboard; key: TranslationKey }[] = [
  { url: "/dashboard", icon: LayoutDashboard, key: "nav.dashboard" },
  { url: "/properties", icon: Building2, key: "nav.properties" },
  { url: "/tenants", icon: Users, key: "nav.tenants" },
  { url: "/expenses", icon: Receipt, key: "nav.expenses" },
  { url: "/analytics", icon: LineChart, key: "nav.analytics" },
  { url: "/calculator", icon: Calculator, key: "nav.calculator" },
  { url: "/settings", icon: Settings, key: "nav.settings" },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { t } = useTranslation();

  return (
    <Sidebar collapsible="icon" className="border-r">
      <SidebarHeader className="px-3 py-4">
        <Link to="/dashboard" className="flex items-center">
          <Logo compact={collapsed} />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const active = path === item.url || path.startsWith(item.url + "/");
                const label = t(item.key);
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={active} tooltip={label}>
                      <Link to={item.url} className="flex items-center gap-3">
                        <item.icon className="size-4" />
                        <span>{label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3 text-[10px] text-muted-foreground">
        {!collapsed && <span>{t("nav.tagline")}</span>}
      </SidebarFooter>
    </Sidebar>
  );
}
