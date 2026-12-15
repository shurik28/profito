/** Shared look for every chart: soft glass tooltip, dotted grid, one easing. */
export const CHART_TOOLTIP = {
  contentStyle: {
    background: "color-mix(in oklab, var(--color-popover) 92%, transparent)",
    border: "none",
    borderRadius: 14,
    fontSize: 12,
    padding: "8px 12px",
    boxShadow: "var(--shadow-lift)",
    backdropFilter: "blur(8px)",
  },
  labelStyle: { fontWeight: 600, marginBottom: 4 },
  cursor: { stroke: "var(--color-border)", strokeWidth: 1 },
} as const;

/** Cursor for bar charts: a soft highlight behind the hovered category. */
export const BAR_CURSOR = { fill: "var(--color-muted)", fillOpacity: 0.5, radius: 8 } as const;

export const CHART_GRID = { stroke: "var(--color-border)", strokeDasharray: "2 6" } as const;

export const CHART_ANIM = { animationDuration: 900, animationEasing: "ease-out" } as const;
