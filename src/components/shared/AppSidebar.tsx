import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Layers, PanelLeftClose, PanelLeftOpen } from "lucide-react";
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
import { MAIN_ITEMS, OVERVIEW_ITEM, REAL_ESTATE_TABS, type NavItem } from "./nav-items";

type PillBox = { top: number; left: number; width: number; height: number };

// Same timing as the sidebar width transition, so everything moves together.
const SYNC = "duration-200 ease-linear";

/**
 * One pill under the active item instead of a background on every item.
 * - Neighbouring items: it glides.
 * - Far away items: it fades in at the new spot (a long sweep would cross unlit labels).
 * - While the sidebar itself animates (collapse, group toggle): it follows every frame, no glide.
 */
function useActivePill(path: string, layoutKey: string) {
  const navRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<PillBox | null>(null);
  const [layoutBusy, setLayoutBusy] = useState(true);
  const [far, setFar] = useState(false);
  const [pillKey, setPillKey] = useState(0);
  const lastRouteTop = useRef<number | null>(null);

  const measure = useCallback((): PillBox | null => {
    const nav = navRef.current;
    if (!nav) return null;
    const active = nav.querySelector<HTMLElement>('[data-active="true"]');
    if (!active) {
      setBox(null);
      return null;
    }
    const n = nav.getBoundingClientRect();
    const a = active.getBoundingClientRect();
    const next = {
      top: a.top - n.top + nav.scrollTop,
      left: a.left - n.left,
      width: a.width,
      height: a.height,
    };
    setBox(next);
    return next;
  }, []);

  // Route change: glide to a neighbour, fade in when far away.
  useLayoutEffect(() => {
    const next = measure();
    const prev = lastRouteTop.current;
    lastRouteTop.current = next ? next.top : null;
    if (next && prev !== null && Math.abs(next.top - prev) > 100) {
      setPillKey((k) => k + 1);
      setFar(true);
      const id = window.setTimeout(() => setFar(false), 260);
      return () => window.clearTimeout(id);
    }
  }, [measure, path]);

  // Follow the nav while its size animates (sidebar collapse, group open/close).
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(nav);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  // No gliding while the layout animates (and on first paint).
  useLayoutEffect(() => {
    setLayoutBusy(true);
    const id = window.setTimeout(() => setLayoutBusy(false), 320);
    return () => window.clearTimeout(id);
  }, [layoutKey]);

  return { navRef, box, glide: !layoutBusy && !far, pillKey };
}

// In the icon rail every row becomes a 32px icon button; the same element is used in both
// modes so nothing is swapped or re-laid out, only sized by CSS in step with the sidebar.
const itemClass = cn(
  "relative z-10 rounded-xl text-[15px] font-semibold text-sidebar-foreground/80 transition-[width,height,padding,color]",
  SYNC,
  "group-data-[collapsible=icon]:!p-[7px]",
  "data-[active=true]:bg-transparent data-[active=true]:text-primary",
);

function NavLink({ item, path, label }: { item: NavItem; path: string; label: string }) {
  const active = path === item.url || path.startsWith(item.url + "/");
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={label} size="lg" className={itemClass}>
        <Link to={item.url} className="flex items-center gap-3">
          <item.icon className="size-[18px]! shrink-0" strokeWidth={1.7} />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** Collapses to zero height with a CSS grid-rows transition; `railHidden` hides it in the icon rail. */
function Collapse({
  open,
  railHidden,
  children,
}: {
  open: boolean;
  railHidden?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows]",
        SYNC,
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        railHidden && "group-data-[collapsible=icon]:grid-rows-[0fr]",
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

export function AppSidebar() {
  const { state, isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { t } = useTranslation();
  const { summary } = usePortfolio();
  const [assetsOpen, setAssetsOpen] = useState(true);
  const { navRef, box, glide, pillKey } = useActivePill(path, `${collapsed}-${assetsOpen}`);

  // On phones the menu is a sheet: close it as soon as a destination is chosen.
  useEffect(() => {
    if (isMobile) setOpenMobile(false);
  }, [path, isMobile, setOpenMobile]);

  const isActive = (url: string) => path === url || path.startsWith(url + "/");
  // Real estate owns its tabs: properties, tenants, cash flow, analytics.
  const isCategoryActive = (c: { id: string; url: string }) =>
    c.id === "real_estate"
      ? [{ url: "/properties" }, ...REAL_ESTATE_TABS].some((i) => isActive(i.url))
      : isActive(c.url);

  return (
    <Sidebar collapsible="icon" variant="floating">
      <SidebarHeader className="px-3 pt-4 pb-2 group-data-[collapsible=icon]:px-0">
        <Link
          to="/dashboard"
          className="flex items-center group-data-[collapsible=icon]:justify-center"
        >
          <Logo compact={collapsed} />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <div ref={navRef} className="relative">
              <div
                key={pillKey}
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute z-0 animate-pill-in rounded-xl bg-primary/12 ring-1 ring-primary/15 ring-inset",
                  glide &&
                    "transition-[top,left,width,height,opacity] duration-[300ms] ease-(--ease-out)",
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
                <NavLink item={OVERVIEW_ITEM} path={path} label={t(OVERVIEW_ITEM.key)} />

                <li className="list-none">
                  {/* Group header: folds away in the icon rail, where categories stand alone. */}
                  <Collapse open railHidden>
                    <button
                      type="button"
                      onClick={() => setAssetsOpen((o) => !o)}
                      aria-expanded={assetsOpen}
                      tabIndex={collapsed ? -1 : 0}
                      className="relative z-10 flex h-12 w-full items-center gap-3 rounded-xl px-2 text-left text-[15px] font-semibold text-sidebar-foreground/80 outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                    >
                      <Layers className="size-[18px] shrink-0" strokeWidth={1.7} />
                      <span className="flex-1">{t("nav.assets")}</span>
                      <ChevronDown
                        className={cn(
                          "size-4 text-muted-foreground transition-transform duration-300 ease-(--ease-out)",
                          assetsOpen && "rotate-180",
                        )}
                      />
                    </button>
                  </Collapse>

                  {/* Always open in the icon rail so the category icons stay visible. */}
                  <div
                    className={cn(
                      "grid transition-[grid-template-rows]",
                      SYNC,
                      assetsOpen
                        ? "grid-rows-[1fr]"
                        : "grid-rows-[0fr] group-data-[collapsible=icon]:grid-rows-[1fr]",
                    )}
                  >
                    <ul
                      className={cn(
                        "min-h-0 space-y-0.5 overflow-hidden pl-5 transition-[padding]",
                        SYNC,
                        "group-data-[collapsible=icon]:pl-0",
                      )}
                    >
                      {ASSET_CATEGORIES.map((c) => {
                        const active = isCategoryActive(c);
                        const cat = summary.categories.find((s) => s.id === c.id);
                        return (
                          <li key={c.id}>
                            <Link
                              to={c.url}
                              data-active={active}
                              title={t(c.labelKey)}
                              className={cn(
                                "relative z-10 flex h-10 items-center gap-3 overflow-hidden rounded-xl px-3 text-[15px] font-semibold outline-none transition-[width,height,padding,color]",
                                SYNC,
                                "focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                                "group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:!p-[7px]",
                                active
                                  ? "text-primary"
                                  : "text-sidebar-foreground/75 hover:bg-sidebar-accent",
                              )}
                            >
                              <c.icon
                                className="size-[18px]! shrink-0"
                                strokeWidth={1.7}
                                style={active ? undefined : { color: c.color }}
                              />
                              <span className="flex-1 truncate">{t(c.labelKey)}</span>
                              <span
                                className={cn(
                                  "text-[13px] tabular-nums",
                                  active ? "opacity-80" : "text-muted-foreground",
                                )}
                              >
                                {cat && cat.count > 0 ? cat.count : "—"}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </li>

                {MAIN_ITEMS.map((item) => (
                  <NavLink key={item.url} item={item} path={path} label={t(item.key)} />
                ))}
              </SidebarMenu>
            </div>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-2 p-3">
        <div
          className={cn(
            "overflow-hidden rounded-2xl bg-linear-to-br from-navy to-[color-mix(in_oklab,var(--navy)_88%,black)] px-4 py-3 text-xs font-medium whitespace-nowrap text-navy-foreground shadow-[inset_0_1px_0_oklch(1_0_0/14%)] transition-opacity",
            SYNC,
            "group-data-[collapsible=icon]:pointer-events-none group-data-[collapsible=icon]:opacity-0",
          )}
        >
          {t("nav.tagline")}
        </div>
        {/* Collapse control lives at the bottom, like Linear and Notion. */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
          title={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
          className="flex h-11 items-center gap-3 overflow-hidden rounded-xl px-3 text-[15px] font-semibold whitespace-nowrap text-sidebar-foreground/70 outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-[18px] shrink-0" strokeWidth={1.7} />
          ) : (
            <PanelLeftClose className="size-[18px] shrink-0" strokeWidth={1.7} />
          )}
          <span className="group-data-[collapsible=icon]:hidden">{t("sidebar.collapse")}</span>
        </button>
      </SidebarFooter>
    </Sidebar>
  );
}
