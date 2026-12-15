import { useMemo } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Property } from "@/features/properties/services/properties";
import { Money } from "@/components/shared/Money";
import { CHART_ANIM } from "./chart-style";

export function PortfolioRentHistoryChart({ properties }: { properties: Property[] }) {
  const data = useMemo(() => {
    if (!properties || properties.length === 0) return [];

    // Extract all unique dates where rent might have changed
    const datesSet = new Set<string>();

    properties.forEach((p) => {
      const periods = p.rental_periods || [];
      periods.forEach((period) => {
        if (period.startDate) {
          datesSet.add(new Date(period.startDate).toISOString());
        }
        if (period.endDate) {
          datesSet.add(new Date(period.endDate).toISOString());
        }
      });
    });

    const sortedDates = Array.from(datesSet).sort((a, b) => a.localeCompare(b));

    if (sortedDates.length === 0) return [];

    // For each date, compute total active rent across the portfolio
    const points = sortedDates.map((dateStr) => {
      let totalRent = 0;

      properties.forEach((p) => {
        const periods = p.rental_periods || [];

        // Find the period active at this date (inclusive of startDate, exclusive of endDate)
        // Or if we want to show point-in-time at the start of the day:
        // Rent is active if dateStr >= startDate and (endDate is null or dateStr < endDate)
        // Wait, if dateStr == endDate, the period is over, so it should not be active.
        const activePeriod = periods.find(
          (period) =>
            period.startDate &&
            new Date(period.startDate).toISOString() <= dateStr &&
            (!period.endDate || new Date(period.endDate).toISOString() > dateStr),
        );

        if (activePeriod) {
          totalRent += Number(activePeriod.amount);
        }
      });

      return {
        dateStr,
        label: new Date(dateStr).toLocaleDateString(undefined, { month: "short", year: "numeric" }),
        value: totalRent,
      };
    });

    // Clean up points to drop intermediate dates if value didn't change (optional, but AreaChart handles it well)

    // Add "Now" point to continue the line to present if the last point isn't already in the future
    const nowISO = new Date().toISOString();
    if (points[points.length - 1].dateStr < nowISO) {
      points.push({
        dateStr: nowISO,
        label: "Now",
        value: points[points.length - 1].value, // current active rent carries over
      });
    } else if (points.length === 1) {
      points.push({
        dateStr: nowISO,
        label: "Now",
        value: points[0].value,
      });
    }

    return points;
  }, [properties]);

  if (data.length === 0) {
    return (
      <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground border border-dashed rounded-xl bg-muted/5">
        No rental history data available
      </div>
    );
  }

  // Determine trend color
  const first = data[0].value;
  const last = data[data.length - 1].value;
  const isUp = last >= first;
  const strokeColor = isUp ? "var(--color-success)" : "var(--color-destructive)";
  const fillUrl = isUp ? "url(#colorSuccessRent)" : "url(#colorDestructiveRent)";

  return (
    <div className="h-[200px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="colorSuccessRent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.2} />
              <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorDestructiveRent" x1="0" y1="0" x2="0" y2="1">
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
                      <Money value={val} /> /mo
                    </p>
                  </div>
                );
              }
              return null;
            }}
          />
          <Area
            {...CHART_ANIM}
            type="stepAfter"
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
