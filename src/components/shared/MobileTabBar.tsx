import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, Layers, LineChart, Settings, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { useTranslation, type TranslationKey } from "@/shared/i18n";
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";

type Tab = { url: string; icon: LucideIcon; key: TranslationKey; match: (path: string) => boolean };

const under = (path: string, url: string) => path === url || path.startsWith(url + "/");

// Four portfolio-wide destinations. Everything about one kind of asset lives under Assets.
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
      ["/tenants", "/expenses", "/calculator", "/history"].some((u) => under(p, u)) ||
      ASSET_CATEGORIES.some((c) => under(p, c.url)),
  },
  {
    url: "/analytics",
    icon: LineChart,
    key: "nav.analytics",
    match: (p) => under(p, "/analytics"),
  },
  { url: "/settings", icon: Settings, key: "nav.settings", match: (p) => under(p, "/settings") },
];

export function MobileTabBar() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { t } = useTranslation();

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
            className={cn(
              "flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[11px] leading-none font-semibold transition-colors duration-200",
              active ? "bg-primary/12 text-primary" : "text-muted-foreground",
            )}
          >
            <tab.icon className="size-[22px]" strokeWidth={active ? 2 : 1.7} />
            <span className="max-w-full truncate">{t(tab.key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
