import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCurrency } from "@/hooks/use-profile";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { CHART_TOOLTIP, CHART_GRID, CHART_ANIM } from "./chart-style";

export function IncomeVsExpenseChart({
  data,
  heightClass = "h-[260px]",
}: {
  data: Array<{ month: string; income: number; expenses: number }>;
  heightClass?: string;
}) {
  const currency = useCurrency();
  const { money } = useMoneyFormat();
  return (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -4, bottom: 0 }}>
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
          <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
          <Bar {...CHART_ANIM} dataKey="income" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} />
          <Bar
            {...CHART_ANIM}
            dataKey="expenses"
            fill="var(--color-chart-4)"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
