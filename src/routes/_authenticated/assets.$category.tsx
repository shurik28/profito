import { createFileRoute, notFound } from "@tanstack/react-router";
import { AssetCategoryPage } from "@/features/assets/components/AssetCategoryPage";
import { isCategoryId, type AssetCategoryId } from "@/features/portfolio/categories";

export const Route = createFileRoute("/_authenticated/assets/$category")({
  beforeLoad: ({ params }) => {
    // Real estate keeps its own pages under /properties.
    if (!isCategoryId(params.category) || params.category === "real_estate") throw notFound();
  },
  validateSearch: (s: Record<string, unknown>): { add?: 1 } =>
    s.add === 1 || s.add === "1" ? { add: 1 } : {},
  component: AssetsPage,
});

function AssetsPage() {
  const { category } = Route.useParams();
  const { add } = Route.useSearch();
  return (
    <AssetCategoryPage
      key={category}
      categoryId={category as Exclude<AssetCategoryId, "real_estate">}
      startAdding={add === 1}
    />
  );
}
