import { Link, useRouterState } from "@tanstack/react-router";
import {
  Calculator,
  History,
  Layers,
  LayoutDashboard,
  LineChart,
  Menu,
  Settings,
  Target,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/shared/lib/utils";
import { useTranslation, type TranslationKey } from "@/shared/i18n";
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";

type Tab = { url: string; icon: LucideIcon; key: TranslationKey; match: (path: string) => boolean };

const under = (path: string, url: string) => path === url || path.startsWith(url + "/");

// Main destinations. Everything about one kind of asset lives under Assets.
const TABS: Tab[] = [
  {
    url: "/dashboard",
    icon: LayoutDashboard,
    key: "nav.dashboard",
    match: (p) => under(p, "/dashboard"),
  },
  {
    url: "/assets",
    icon: Layers,
    key: "nav.assets",
    match: (p) =>
      under(p, "/assets") ||
      ["/tenants", "/expenses"].some((u) => under(p, u)) ||
      ASSET_CATEGORIES.some((c) => under(p, c.url)),
  },
  { url: "/planning", icon: Target, key: "nav.planning", match: (p) => under(p, "/planning") },
];

// Everything else opens from the last icon.
const MORE: Tab[] = [
  { url: "/analytics", icon: LineChart, key: "nav.analytics", match: (p) => under(p, "/analytics") },
  { url: "/history", icon: History, key: "nav.history", match: (p) => under(p, "/history") },
  {
    url: "/calculator",
    icon: Calculator,
    key: "nav.calculator",
    match: (p) => under(p, "/calculator"),
  },
  { url: "/settings", icon: Settings, key: "nav.settings", match: (p) => under(p, "/settings") },
];

const ITEM =
  "flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[11px] leading-none font-semibold transition-colors duration-200";

export function MobileTabBar() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { t } = useTranslation();
  const moreActive = MORE.some((m) => m.match(path));

  return (
    <nav
      aria-label="Primary"
      className="surface-frame fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 grid grid-cols-4 items-stretch gap-1 rounded-3xl p-1.5 md:hidden"
    >
      {TABS.map((tab) => {
        const active = tab.match(path);
        return (
          <Link
            key={tab.url}
            to={tab.url}
            aria-current={active ? "page" : undefined}
            className={cn(ITEM, active ? "bg-primary/12 text-primary" : "text-muted-foreground")}
          >
            <tab.icon className="size-[22px]" strokeWidth={active ? 2 : 1.7} />
            <span className="max-w-full truncate">{t(tab.key)}</span>
          </Link>
        );
      })}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t("nav.more")}
            className={cn(ITEM, moreActive ? "bg-primary/12 text-primary" : "text-muted-foreground")}
          >
            <Menu className="size-[22px]" strokeWidth={moreActive ? 2 : 1.7} />
            <span className="max-w-full truncate">{t("nav.more")}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" sideOffset={12} className="w-56 rounded-2xl p-2">
          {MORE.map((m) => (
            <DropdownMenuItem key={m.url} asChild className="rounded-xl py-3 text-[15px]">
              <Link to={m.url}>
                <m.icon className="mr-3 size-5" /> {t(m.key)}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
