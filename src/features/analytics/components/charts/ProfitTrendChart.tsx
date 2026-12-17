import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCurrency } from "@/hooks/use-profile";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { CHART_TOOLTIP, CHART_GRID, CHART_ANIM } from "./chart-style";

export function ProfitTrendChart({ data }: { data: Array<{ month: string; profit: number }> }) {
  const currency = useCurrency();
  const { money } = useMoneyFormat();
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -4, bottom: 0 }}>
          <defs>
            <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid {...CHART_GRID} vertical={false} />
          <XAxis
            dataKey="month"
            stroke="var(--color-muted-foreground)"
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            stroke="var(--color-muted-foreground)"
            tick={{ fontSize: 11 }}
            tickFormatter={(v) => money(v, currency, undefined, { notation: "compact" })}
            axisLine={false}
            tickLine={false}
            width={60}
          />
          <Tooltip {...CHART_TOOLTIP} formatter={(v: number) => money(v, currency)} />
          <Area
            {...CHART_ANIM}
            type="monotone"
            dataKey="profit"
            stroke="var(--color-primary)"
            strokeWidth={2}
            fill="url(#profitFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
