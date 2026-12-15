import { useMemo } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Property } from "@/features/properties/services/properties";
import { Money } from "@/components/shared/Money";
import { CHART_ANIM } from "./chart-style";

export function PortfolioAppreciationChart({ properties }: { properties: Property[] }) {
  const data = useMemo(() => {
    if (!properties || properties.length === 0) return [];

    // Extract all unique dates where a property value changed
    const datesSet = new Set<string>();

    properties.forEach((p) => {
      if (p.purchase_date) {
        datesSet.add(new Date(p.purchase_date).toISOString());
      } else if (p.created_at) {
        datesSet.add(new Date(p.created_at).toISOString());
      }

      const history = p.property_value_history || [];
      for (const h of history) {
        datesSet.add(new Date(h.effectiveDate).toISOString());
      }
    });

    const sortedDates = Array.from(datesSet).sort((a, b) => a.localeCompare(b));

    if (sortedDates.length === 0) return [];

    // For each date, compute total portfolio value
    const points = sortedDates.map((dateStr) => {
      let totalValue = 0;

      properties.forEach((p) => {
        let propertyValueAtDate = 0;

        const purchaseD = p.purchase_date
          ? new Date(p.purchase_date).toISOString()
          : new Date(p.created_at).toISOString();

        // If property was purchased after this date, its value is 0
        if (purchaseD > dateStr) {
          propertyValueAtDate = 0;
        } else {
          // Base value is purchase price
          propertyValueAtDate = Number(p.purchase_price || 0);

          // Check history up to this date
          const history = p.property_value_history || [];
          const pastRecords = history.filter(
            (h) => new Date(h.effectiveDate).toISOString() <= dateStr,
          );

          if (pastRecords.length > 0) {
            // Sort by effectiveDate descending to get the latest
            pastRecords.sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));
            propertyValueAtDate = Number(pastRecords[0].value);
          }
        }

        totalValue += propertyValueAtDate;
      });

      return {
        dateStr,
        label: new Date(dateStr).toLocaleDateString(undefined, { month: "short", year: "numeric" }),
        value: totalValue,
      };
    });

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
  }, [properties]);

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
