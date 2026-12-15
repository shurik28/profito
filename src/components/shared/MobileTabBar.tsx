import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/shared/lib/utils";
import { useTranslation } from "@/shared/i18n";
import { NAV_ITEMS } from "./nav-items";

// Five primary destinations; the rest stay reachable from the menu and ⌘K.
const PRIMARY = ["/dashboard", "/properties", "/expenses", "/analytics", "/settings"];

export function MobileTabBar() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { t } = useTranslation();
  const items = NAV_ITEMS.filter((i) => PRIMARY.includes(i.url));

  return (
    <nav
      aria-label="Primary"
      className="surface-frame fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-2xl p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
    >
      {items.map((item) => {
        const active = path === item.url || path.startsWith(item.url + "/");
        return (
          <Link
            key={item.url}
            to={item.url}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-semibold transition-colors duration-200",
              active
                ? "bg-primary text-primary-foreground shadow-[0_10px_22px_-12px_var(--primary)]"
                : "text-muted-foreground",
            )}
          >
            <item.icon className="size-5" strokeWidth={1.7} />
            <span className="max-w-full truncate">{t(item.key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
