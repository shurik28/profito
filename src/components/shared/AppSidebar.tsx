import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Layers } from "lucide-react";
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
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";
import { usePortfolio } from "@/features/portfolio/hooks/use-portfolio";
import { Logo } from "./Logo";
import { useTranslation } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { MAIN_ITEMS, OVERVIEW_ITEM, TENANTS_ITEM, type NavItem } from "./nav-items";

type PillBox = { top: number; left: number; width: number; height: number };

/**
 * One pill that glides under the active item instead of a background on every item.
 * It glides when the route changes, but jumps (no transition) while the sidebar itself is
 * animating (collapse, group open/close) and on first paint, so it never sweeps in from a corner.
 */
function useActivePill(path: string, layoutKey: string) {
  const navRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<PillBox | null>(null);
  const [glide, setGlide] = useState(false);

  const measure = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;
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
  }, []);

  // Re-measure after every route change.
  useLayoutEffect(measure, [measure, path, layoutKey]);

  // Follow the nav while its size animates (sidebar collapse, group open/close).
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  // No gliding while the layout animates (and on first paint).
  useEffect(() => {
    setGlide(false);
    const id = window.setTimeout(() => setGlide(true), 400);
    return () => window.clearTimeout(id);
  }, [layoutKey]);

  return { navRef, box, glide };
}

const itemClass =
  "relative z-10 rounded-xl font-semibold text-sidebar-foreground/80 transition-colors duration-200 data-[active=true]:bg-transparent data-[active=true]:text-primary-foreground data-[active=true]:delay-100";

function NavLink({
  item,
  path,
  label,
  compact,
}: {
  item: NavItem;
  path: string;
  label: string;
  compact: boolean;
}) {
  const active = path === item.url || path.startsWith(item.url + "/");
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={active}
        tooltip={label}
        size={compact ? "default" : "lg"}
        className={itemClass}
      >
        <Link to={item.url} className="flex items-center gap-3">
          <item.icon className="size-[1.15rem]" strokeWidth={1.7} />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { t } = useTranslation();
  const { summary } = usePortfolio();
  const [assetsOpen, setAssetsOpen] = useState(true);
  const { navRef, box, glide } = useActivePill(path, `${collapsed}-${assetsOpen}`);

  const isCategoryActive = (url: string) => path === url || path.startsWith(url + "/");
  const tenantsActive = isCategoryActive(TENANTS_ITEM.url);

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
                className={cn(
                  "pointer-events-none absolute z-0 rounded-xl bg-linear-to-br from-primary to-[color-mix(in_oklab,var(--primary)_80%,var(--navy))] shadow-[0_10px_22px_-12px_color-mix(in_oklab,var(--primary)_80%,transparent)]",
                  glide &&
                    "transition-[top,left,width,height,opacity] duration-[450ms] ease-(--ease-out)",
                )}
                style={{
                  top: box?.top ?? 0,
                  left: box?.left ?? 0,
                  width: box?.width ?? 0,
                  height: box?.height ?? 0,
                  opacity: box ? 1 : 0,
                }}
              />
              <SidebarMenu className="gap-1">
                <NavLink
                  item={OVERVIEW_ITEM}
                  path={path}
                  label={t(OVERVIEW_ITEM.key)}
                  compact={collapsed}
                />

                {collapsed ? (
                  // Icon rail: show the categories flat, each with a tooltip.
                  ASSET_CATEGORIES.map((c) => (
                    <SidebarMenuItem key={c.id}>
                      <SidebarMenuButton
                        asChild
                        isActive={isCategoryActive(c.url)}
                        tooltip={t(c.labelKey)}
                        size="default"
                        className={itemClass}
                      >
                        <Link to={c.url}>
                          <c.icon className="size-[1.15rem]" strokeWidth={1.7} />
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))
                ) : (
                  <li className="list-none">
                    <button
                      type="button"
                      onClick={() => setAssetsOpen((o) => !o)}
                      aria-expanded={assetsOpen}
                      className="relative z-10 flex h-12 w-full items-center gap-3 rounded-xl px-2 text-left text-sm font-semibold text-sidebar-foreground/80 outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                    >
                      <Layers className="size-[1.15rem]" strokeWidth={1.7} />
                      <span className="flex-1">{t("nav.assets")}</span>
                      <ChevronDown
                        className={cn(
                          "size-4 text-muted-foreground transition-transform duration-300 ease-(--ease-out)",
                          assetsOpen && "rotate-180",
                        )}
                      />
                    </button>
                    <div
                      className={cn(
                        "grid transition-[grid-template-rows] duration-300 ease-(--ease-out)",
                        assetsOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                      )}
                    >
                      <ul className="relative min-h-0 space-y-0.5 overflow-hidden pl-5">
                        {ASSET_CATEGORIES.map((c) => {
                          const active = isCategoryActive(c.url);
                          const cat = summary.categories.find((s) => s.id === c.id);
                          return (
                            <li key={c.id}>
                              <Link
                                to={c.url}
                                data-active={active}
                                tabIndex={assetsOpen ? 0 : -1}
                                className={cn(
                                  "relative z-10 flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                                  active
                                    ? "text-primary-foreground delay-100"
                                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent",
                                )}
                              >
                                <span
                                  className="size-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: active ? "currentColor" : c.color }}
                                />
                                <span className="flex-1 truncate">{t(c.labelKey)}</span>
                                <span
                                  className={cn(
                                    "text-xs tabular-nums",
                                    active ? "opacity-80" : "text-muted-foreground",
                                  )}
                                >
                                  {cat && cat.count > 0 ? cat.count : "—"}
                                </span>
                              </Link>
                              {c.id === "real_estate" && (
                                <Link
                                  to={TENANTS_ITEM.url}
                                  data-active={tenantsActive}
                                  tabIndex={assetsOpen ? 0 : -1}
                                  className={cn(
                                    "relative z-10 mt-0.5 ml-5 flex h-9 items-center gap-3 rounded-xl px-3 text-[13px] font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                                    tenantsActive
                                      ? "text-primary-foreground delay-100"
                                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent",
                                  )}
                                >
                                  <TENANTS_ITEM.icon className="size-4" strokeWidth={1.7} />
                                  <span className="truncate">{t(TENANTS_ITEM.key)}</span>
                                </Link>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </li>
                )}

                {MAIN_ITEMS.map((item) => (
                  <NavLink
                    key={item.url}
                    item={item}
                    path={path}
                    label={t(item.key)}
                    compact={collapsed}
                  />
                ))}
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
