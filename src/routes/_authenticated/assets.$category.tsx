import { createFileRoute, notFound } from "@tanstack/react-router";
import { CategoryEmptyPage } from "@/features/portfolio/components/CategoryEmptyPage";
import { isCategoryId } from "@/features/portfolio/categories";

export const Route = createFileRoute("/_authenticated/assets/$category")({
  beforeLoad: ({ params }) => {
    // Real estate keeps its own pages under /properties.
    if (!isCategoryId(params.category) || params.category === "real_estate") throw notFound();
  },
  component: AssetCategoryPage,
});

function AssetCategoryPage() {
  const { category } = Route.useParams();
  return <CategoryEmptyPage categoryId={isCategoryId(category) ? category : "other"} />;
}
