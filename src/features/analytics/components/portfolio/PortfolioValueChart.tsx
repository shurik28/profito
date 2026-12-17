import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useFx } from "@/hooks/use-fx";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { useTranslation } from "@/shared/i18n";
import type { SeriesPoint } from "../../logic/portfolio-series";
import { CHART_ANIM, CHART_GRID, CHART_TOOLTIP } from "../charts/chart-style";

/** Total value of every asset over time, in the chosen display currency. */
export function PortfolioValueChart({ series }: { series: SeriesPoint[] }) {
  const { currency, convert } = useFx();
  const { money, hidden } = useMoneyFormat();
  const { bcp47 } = useTranslation();
  const data = series.map((p) => ({
    label: new Intl.DateTimeFormat(bcp47, { day: "numeric", month: "short" }).format(
      new Date(p.date + "T00:00:00Z"),
    ),
    value: convert(p.total),
  }));

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -4, bottom: 0 }}>
          <defs>
            <linearGradient id="portfolioValueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid {...CHART_GRID} vertical={false} />
          <XAxis
            dataKey="label"
            stroke="var(--color-muted-foreground)"
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            stroke="var(--color-muted-foreground)"
            tick={{ fontSize: 11 }}
            tickFormatter={(v) =>
              hidden ? "" : money(v, currency, bcp47, { notation: "compact" })
            }
            axisLine={false}
            tickLine={false}
            width={60}
            domain={["auto", "auto"]}
          />
          <Tooltip {...CHART_TOOLTIP} formatter={(v: number) => money(v, currency, bcp47)} />
          <Area
            {...CHART_ANIM}
            type="monotone"
            dataKey="value"
            stroke="var(--color-primary)"
            strokeWidth={2.5}
            fill="url(#portfolioValueFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
