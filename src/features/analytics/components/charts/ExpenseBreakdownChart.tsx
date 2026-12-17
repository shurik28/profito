import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useCurrency } from "@/hooks/use-profile";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { CHART_TOOLTIP, CHART_ANIM } from "./chart-style";

const COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-primary)",
  "var(--color-warning)",
  "var(--color-muted-foreground)",
];

export function ExpenseBreakdownChart({ data }: { data: Array<{ name: string; value: number }> }) {
  const currency = useCurrency();
  const { money } = useMoneyFormat();
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            {...CHART_ANIM}
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={55}
            outerRadius={90}
            paddingAngle={2}
            stroke="var(--color-card)"
            strokeWidth={2}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip {...CHART_TOOLTIP} formatter={(v: number) => money(v, currency)} />
          <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
