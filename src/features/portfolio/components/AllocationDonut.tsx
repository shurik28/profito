import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { Money } from "@/components/shared/Money";
import { useTranslation } from "@/shared/i18n";
import { formatPercent } from "@/shared/lib/format";
import { ASSET_CATEGORIES } from "../categories";
import type { PortfolioSummary } from "../services/portfolio";

export function AllocationDonut({ summary }: { summary: PortfolioSummary }) {
  const { t } = useTranslation();
  const slices = summary.categories.filter((c) => c.value > 0);
  const hasData = slices.length > 0;
  const chartData = hasData ? slices : [{ id: "empty", value: 1 }];

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative size-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={hasData && slices.length > 1 ? 3 : 0}
              cornerRadius={6}
              stroke="none"
              isAnimationActive
              animationDuration={900}
            >
              {chartData.map((s) => (
                <Cell
                  key={s.id}
                  fill={
                    hasData
                      ? (ASSET_CATEGORIES.find((c) => c.id === s.id)?.color ?? "var(--muted)")
                      : "var(--muted)"
                  }
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-xs text-muted-foreground">{t("dash.totalAssets")}</div>
            <div className="text-lg font-semibold">
              <Money value={summary.totalValue} />
            </div>
          </div>
        </div>
      </div>
      <ul className="w-full space-y-2.5">
        {summary.categories.map((c) => {
          const meta = ASSET_CATEGORIES.find((m) => m.id === c.id)!;
          return (
            <li key={c.id} className="flex items-center gap-3 text-sm">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              <span className="flex-1 font-medium">{t(meta.labelKey)}</span>
              <span className="tabular-nums text-muted-foreground">
                {formatPercent(c.share * 100, 0)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
