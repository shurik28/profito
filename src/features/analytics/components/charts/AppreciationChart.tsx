import { useMemo } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Property } from "@/features/properties/services/properties";
import { Money } from "@/components/shared/Money";
import { CHART_ANIM } from "./chart-style";

export function AppreciationChart({ property }: { property: Property }) {
  const data = useMemo(() => {
    const points: { dateStr: string; label: string; value: number }[] = [];

    // Start with purchase price if available
    if (property.purchase_price) {
      const d = property.purchase_date
        ? new Date(property.purchase_date)
        : new Date(property.created_at);
      points.push({
        dateStr: d.toISOString(),
        label: d.toLocaleDateString(undefined, { month: "short", year: "numeric" }),
        value: Number(property.purchase_price),
      });
    }

    // Add all history points
    const history = property.property_value_history || [];
    const sortedHistory = [...history].sort((a, b) =>
      a.effectiveDate.localeCompare(b.effectiveDate),
    );

    for (const h of sortedHistory) {
      const d = new Date(h.effectiveDate);
      points.push({
        dateStr: h.effectiveDate,
        label: d.toLocaleDateString(undefined, { month: "short", year: "numeric" }),
        value: Number(h.value),
      });
    }

    // If we only have 1 point, duplicate it to draw a line
    if (points.length === 1) {
      const p = points[0];
      const d = new Date();
      points.push({
        dateStr: d.toISOString(),
        label: "Now",
        value: p.value,
      });
    }

    return points;
  }, [property]);

  if (data.length === 0) {
    return (
      <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground border border-dashed rounded-xl bg-muted/5">
        No valuation data available
      </div>
    );
  }

  // Determine trend color
  const first = data[0].value;
  const last = data[data.length - 1].value;
  const isUp = last >= first;
  const strokeColor = isUp ? "var(--color-success)" : "var(--color-destructive)";
  const fillUrl = isUp ? "url(#colorSuccess)" : "url(#colorDestructive)";

  return (
    <div className="h-[200px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="colorSuccess" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.2} />
              <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorDestructive" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-destructive)" stopOpacity={0.2} />
              <stop offset="95%" stopColor="var(--color-destructive)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
            dy={10}
            minTickGap={20}
          />
          <YAxis hide domain={["auto", "auto"]} />
          <Tooltip
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const val = payload[0].value as number;
                return (
                  <div className="rounded-xl border bg-background px-3 py-2 shadow-sm">
                    <p className="text-[10px] font-medium text-muted-foreground mb-1">
                      {payload[0].payload.label}
                    </p>
                    <p className="text-sm font-bold text-foreground">
                      <Money value={val} />
                    </p>
                  </div>
                );
              }
              return null;
            }}
          />
          <Area
            {...CHART_ANIM}
            type="monotone"
            dataKey="value"
            stroke={strokeColor}
            fillOpacity={1}
            fill={fillUrl}
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
