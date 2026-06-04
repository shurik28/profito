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

export type PropertyComparisonData = {
  name: string;
  totalReturn: number;
  capitalGrowth: number;
  cashFlow: number;
};

export function PropertyComparisonChart({ data }: { data: PropertyComparisonData[] }) {
  return (
    <div className="h-[300px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            stroke="var(--color-muted-foreground)"
            tick={{ fontSize: 11 }}
            tickFormatter={(v) => {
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
            contentStyle={{
              background: "var(--color-popover)",
              border: "1px solid var(--color-border)",
              borderRadius: 12,
              fontSize: 12,
              color: "var(--color-foreground)",
            }}
            formatter={(v: number, name: string) => [
              `$${v.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
              name === "totalReturn"
                ? "Total Return"
                : name === "capitalGrowth"
                  ? "Capital Growth"
                  : "Cash Flow",
            ]}
          />
          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
          <ReferenceLine x={0} stroke="var(--color-border)" />
          <Bar
            dataKey="totalReturn"
            name="Total Return"
            fill="var(--color-primary)"
            radius={[0, 4, 4, 0]}
            barSize={12}
          />
          <Bar
            dataKey="capitalGrowth"
            name="Capital Growth"
            fill="var(--color-success)"
            radius={[0, 4, 4, 0]}
            barSize={12}
          />
          <Bar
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
