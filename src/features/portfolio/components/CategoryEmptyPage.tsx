import { TopBar } from "@/components/shared/TopBar";
import { EmptyState } from "@/components/shared/EmptyState";
import { useTranslation } from "@/shared/i18n";
import { ASSET_CATEGORIES, type AssetCategoryId } from "../categories";

/** Placeholder page for categories that have no data yet. */
export function CategoryEmptyPage({ categoryId }: { categoryId: AssetCategoryId }) {
  const { t } = useTranslation();
  const category = ASSET_CATEGORIES.find((c) => c.id === categoryId)!;

  return (
    <>
      <TopBar title={t(category.labelKey)} description={t("cat.pageDesc")} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <EmptyState
          icon={<category.icon className="size-5" />}
          title={t("cat.emptyTitle", { name: t(category.labelKey).toLowerCase() })}
          description={t("cat.emptyBody")}
        />
      </main>
    </>
  );
}
