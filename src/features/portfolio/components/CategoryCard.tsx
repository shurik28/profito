import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Money } from "@/components/shared/Money";
import { useTranslation } from "@/shared/i18n";
import { formatPercent } from "@/shared/lib/format";
import type { AssetCategory } from "../categories";
import type { CategorySummary } from "../services/portfolio";

export function CategoryCard({
  category,
  summary,
  delay = 0,
}: {
  category: AssetCategory;
  summary: CategorySummary;
  delay?: number;
}) {
  const { t } = useTranslation();
  const empty = summary.count === 0;

  return (
    <Link
      to={category.url}
      style={{ animationDelay: `${delay}ms` }}
      className="surface-card group animate-rise flex flex-col gap-4 rounded-card p-5 outline-none transition-transform duration-300 ease-(--ease-out) hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-center gap-3">
        <span
          className="grid size-10 place-items-center rounded-full text-white"
          style={{ backgroundColor: category.color }}
        >
          <category.icon className="size-5" strokeWidth={1.7} />
        </span>
        <div className="flex-1">
          <div className="font-semibold">{t(category.labelKey)}</div>
          <div className="text-xs text-muted-foreground">
            {empty ? t("cat.noAssets") : t("cat.assetCount", { n: summary.count })}
          </div>
        </div>
        <ArrowUpRight className="size-4 text-muted-foreground transition-colors group-hover:text-foreground" />
      </div>
      {empty ? (
        <p className="text-sm text-muted-foreground">{t("cat.emptyHint")}</p>
      ) : (
        <div className="flex items-end justify-between">
          <div className="text-2xl font-semibold tracking-tight">
            <Money value={summary.value} />
          </div>
          <div className="text-xs text-muted-foreground">
            {formatPercent(summary.share * 100, 0)} {t("cat.ofPortfolio")}
          </div>
        </div>
      )}
    </Link>
  );
}
