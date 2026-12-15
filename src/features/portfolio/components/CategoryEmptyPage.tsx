import { TopBar } from "@/components/shared/TopBar";
import { AnimatedMoney } from "@/components/shared/AnimatedMoney";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { useTranslation, type TranslationKey } from "@/shared/i18n";
import { formatPercent } from "@/shared/lib/format";
import { ASSET_CATEGORIES, type AssetCategoryId } from "../categories";
import { usePortfolio } from "../hooks/use-portfolio";

const DESC_KEYS: Record<AssetCategoryId, TranslationKey> = {
  real_estate: "cat.desc.real_estate",
  crypto: "cat.desc.crypto",
  deposits: "cat.desc.deposits",
  financial: "cat.desc.financial",
  cash: "cat.desc.cash",
  other: "cat.desc.other",
};

/** Category page for asset types that have no data yet: same layout the real page will use. */
export function CategoryEmptyPage({ categoryId }: { categoryId: AssetCategoryId }) {
  const { t } = useTranslation();
  const { summary } = usePortfolio();
  const category = ASSET_CATEGORIES.find((c) => c.id === categoryId)!;
  const own = summary.categories.find((c) => c.id === categoryId);

  return (
    <>
      <TopBar title={t(category.labelKey)} description={t("cat.pageDesc")} />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <section className="grid grid-cols-2 gap-3 sm:gap-4">
          <KpiCard
            label={t("cat.value")}
            value={<AnimatedMoney value={own?.value ?? 0} />}
            hint={t("cat.assetsCount", { n: own?.count ?? 0 })}
          />
          <KpiCard
            delay={60}
            label={t("cat.share")}
            value={formatPercent((own?.share ?? 0) * 100, 0)}
            hint={t("dash.allCategories")}
          />
        </section>

        <div className="surface-card animate-rise flex flex-col items-center rounded-card px-6 py-12 text-center">
          <span
            className="flex size-14 items-center justify-center rounded-2xl bg-muted"
            style={{ color: category.color }}
          >
            <category.icon className="size-6" strokeWidth={1.7} />
          </span>
          <h2 className="mt-5 text-lg font-semibold tracking-tight">
            {t("cat.emptyTitle", { name: t(category.labelKey).toLowerCase() })}
          </h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">{t(DESC_KEYS[categoryId])}</p>
          <p className="mt-4 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            {t("cat.emptyBody")}
          </p>
        </div>
      </main>
    </>
  );
}
