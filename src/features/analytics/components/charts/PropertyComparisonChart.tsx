import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
  ReferenceLine,
} from "recharts";
import { HIDDEN_AMOUNT } from "@/hooks/use-hide-balances";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { CHART_TOOLTIP, CHART_GRID, CHART_ANIM } from "./chart-style";

export type PropertyComparisonData = {
  name: string;
  totalReturn: number;
  capitalGrowth: number;
  cashFlow: number;
};

export function PropertyComparisonChart({ data }: { data: PropertyComparisonData[] }) {
  const { hidden } = useMoneyFormat();
  return (
    <div className="h-[300px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid {...CHART_GRID} horizontal={false} />
          <XAxis
            type="number"
            stroke="var(--color-muted-foreground)"
            tick={{ fontSize: 11 }}
            tickFormatter={(v) => {
              if (hidden) return "";
              if (Math.abs(v) >= 1000) return `$${(v / 1000).toFixed(0)}k`;
              return `$${v}`;
            }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            stroke="var(--color-muted-foreground)"
            tick={{ fontSize: 11 }}
            width={120}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            {...CHART_TOOLTIP}
            formatter={(v: number, name: string) => [
              hidden
                ? HIDDEN_AMOUNT
                : `$${v.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
              name === "totalReturn"
                ? "Profit earned"
                : name === "capitalGrowth"
                  ? "Unrealized gain"
                  : "Cash Flow",
            ]}
          />
          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
          <ReferenceLine x={0} stroke="var(--color-border)" />
          <Bar
            {...CHART_ANIM}
            dataKey="totalReturn"
            name="Profit earned"
            fill="var(--color-primary)"
            radius={[0, 4, 4, 0]}
            barSize={12}
          />
          <Bar
            {...CHART_ANIM}
            dataKey="capitalGrowth"
            name="Unrealized gain"
            fill="var(--color-success)"
            radius={[0, 4, 4, 0]}
            barSize={12}
          />
          <Bar
            {...CHART_ANIM}
            dataKey="cashFlow"
            name="Cash Flow"
            fill="var(--color-muted-foreground)"
            radius={[0, 4, 4, 0]}
            barSize={12}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
