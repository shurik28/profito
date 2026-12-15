import { useLayoutEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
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
import { useTranslation } from "@/shared/i18n";
import { NAV_ITEMS } from "./nav-items";

type PillBox = { top: number; left: number; width: number; height: number };

/** One pill that glides under the active item instead of a background on every item. */
function useActivePill(deps: unknown[]) {
  const navRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<PillBox | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const active = nav.querySelector<HTMLElement>('[data-active="true"]');
      if (!active) return setBox(null);
      const n = nav.getBoundingClientRect();
      const a = active.getBoundingClientRect();
      setBox({
        top: a.top - n.top + nav.scrollTop,
        left: a.left - n.left,
        width: a.width,
        height: a.height,
      });
    };
    measure();
    // Re-measure once the sidebar width transition has finished.
    const id = window.setTimeout(measure, 260);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("resize", measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { navRef, box };
}

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { t } = useTranslation();
  const { navRef, box } = useActivePill([path, collapsed]);

  return (
    <Sidebar collapsible="icon" variant="floating" className="p-3">
      <SidebarHeader className="px-3 pt-4 pb-2">
        <Link to="/dashboard" className="flex items-center">
          <Logo compact={collapsed} />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <div ref={navRef} className="relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-0 rounded-xl bg-linear-to-br from-primary to-[color-mix(in_oklab,var(--primary)_80%,var(--navy))] shadow-[0_10px_22px_-12px_color-mix(in_oklab,var(--primary)_80%,transparent)] transition-[top,left,width,height,opacity] duration-[450ms] ease-(--ease-out)"
                style={{
                  top: box?.top ?? 0,
                  left: box?.left ?? 0,
                  width: box?.width ?? 0,
                  height: box?.height ?? 0,
                  opacity: box ? 1 : 0,
                }}
              />
              <SidebarMenu className="gap-1">
                {NAV_ITEMS.map((item) => {
                  const active = path === item.url || path.startsWith(item.url + "/");
                  const label = t(item.key);
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={label}
                        size="lg"
                        className="relative z-10 rounded-xl font-semibold text-sidebar-foreground/80 transition-colors duration-200 data-[active=true]:bg-transparent data-[active=true]:text-primary-foreground data-[active=true]:delay-100"
                      >
                        <Link to={item.url} className="flex items-center gap-3">
                          <item.icon className="size-[1.15rem]" strokeWidth={1.7} />
                          <span>{label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </div>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3">
        {!collapsed && (
          <div className="rounded-2xl bg-linear-to-br from-navy to-[color-mix(in_oklab,var(--navy)_88%,black)] px-4 py-3 text-xs font-medium text-navy-foreground shadow-[inset_0_1px_0_oklch(1_0_0/14%)]">
            {t("nav.tagline")}
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
