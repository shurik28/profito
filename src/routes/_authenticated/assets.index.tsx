import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, History } from "lucide-react";
import { TopBar } from "@/components/shared/TopBar";
import { Money } from "@/components/shared/Money";
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";
import { usePortfolio } from "@/features/portfolio/hooks/use-portfolio";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/_authenticated/assets/")({
  component: AssetsHub,
});

/** One calm list of every kind of asset; each opens its own section with its tabs. */
function AssetsHub() {
  const { t } = useTranslation();
  const { summary } = usePortfolio();

  return (
    <>
      <TopBar title={t("nav.assets")} />
      <div className="mx-auto w-full max-w-3xl space-y-3 px-4 pb-8 sm:px-6">
        {ASSET_CATEGORIES.map((c) => {
          const cat = summary.categories.find((s) => s.id === c.id);
          return (
            <Link
              key={c.id}
              to={c.url}
              className="surface-card flex items-center gap-4 rounded-3xl p-4 transition-transform duration-200 active:scale-[0.99]"
            >
              <span
                className="flex size-12 shrink-0 items-center justify-center rounded-2xl"
                style={{ backgroundColor: `color-mix(in oklab, ${c.color} 14%, transparent)` }}
              >
                <c.icon className="size-6" strokeWidth={1.7} style={{ color: c.color }} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{t(c.labelKey)}</p>
                <p className="text-xs text-muted-foreground">
                  {t("cat.assetsCount", { n: cat?.count ?? 0 })}
                </p>
              </div>
              {cat && cat.count > 0 && (
                <Money value={cat.value} className="text-sm font-semibold" />
              )}
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          );
        })}
        <Link
          to="/history"
          className="surface-card flex items-center gap-4 rounded-3xl p-4 transition-transform duration-200 active:scale-[0.99]"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-muted">
            <History className="size-6 text-muted-foreground" strokeWidth={1.7} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{t("nav.history")}</p>
            <p className="text-xs text-muted-foreground">{t("hist.desc")}</p>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      </div>
    </>
  );
}
