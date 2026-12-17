import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/shared/lib/utils";
import { useTranslation, type TranslationKey } from "@/shared/i18n";

const TABS: { url: string; key: TranslationKey }[] = [
  { url: "/properties", key: "re.tab.overview" },
  { url: "/tenants", key: "nav.tenants" },
  { url: "/expenses", key: "nav.cashflow" },
  { url: "/properties/analytics", key: "nav.analytics" },
];

/** Section tabs shared by every Real estate page. */
export function RealEstateTabs() {
  const { t } = useTranslation();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const isActive = (url: string) =>
    url === "/properties"
      ? path === "/properties" || path === "/properties/"
      : path.startsWith(url);

  return (
    <nav
      aria-label={t("cat.real_estate")}
      className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-4 pt-4 sm:px-6"
    >
      {TABS.map((tab) => (
        <Link
          key={tab.url}
          to={tab.url}
          aria-current={isActive(tab.url) ? "page" : undefined}
          className={cn(
            "shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-200",
            isActive(tab.url)
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {t(tab.key)}
        </Link>
      ))}
    </nav>
  );
}
