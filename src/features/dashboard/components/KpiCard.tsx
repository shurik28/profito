import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export type KpiTone = "default" | "royal" | "navy" | "teal";

const TONE_STYLES: Record<KpiTone, string> = {
  default: "surface-card",
  royal:
    "bg-linear-to-br from-royal to-[color-mix(in_oklab,var(--royal)_72%,black)] text-white shadow-[inset_0_1px_0_oklch(1_0_0/22%),0_18px_40px_-22px_var(--royal)]",
  navy: "bg-linear-to-br from-navy to-[color-mix(in_oklab,var(--navy)_88%,black)] text-navy-foreground shadow-[inset_0_1px_0_oklch(1_0_0/14%),var(--shadow-soft)]",
  teal: "bg-linear-to-br from-teal to-[color-mix(in_oklab,var(--teal)_70%,var(--royal))] text-white shadow-[inset_0_1px_0_oklch(1_0_0/22%),0_18px_40px_-22px_var(--teal)]",
};

export function KpiCard({
  label,
  value,
  hint,
  tooltip,
  trend,
  loading,
  className,
  tone = "default",
  delay = 0,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tooltip?: string;
  trend?: { value: number; suffix?: string };
  loading?: boolean;
  className?: string;
  /** Coloured tiles give the dashboard a rhythm; use one to three per screen. */
  tone?: KpiTone;
  /** Stagger the entrance animation, in milliseconds. */
  delay?: number;
}) {
  const coloured = tone !== "default";
  return (
    <div
      style={{ animationDelay: `${delay}ms` }}
      className={cn(
        "animate-rise rounded-card p-5",
        TONE_STYLES[tone],
        // Status colours need lighter shades on a coloured background.
        coloured && "[&_.text-success]:text-emerald-300 [&_.text-destructive]:text-rose-300",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-center gap-1.5 text-sm font-medium",
          coloured ? "text-white/75" : "text-muted-foreground",
        )}
      >
        {label}
        {tooltip && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" className="opacity-70 transition-opacity hover:opacity-100">
                  <Info className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[200px] text-center">
                <p>{tooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-9 w-32" />
      ) : (
        <div className="mt-3 text-[clamp(1.375rem,6.2vw,1.875rem)] leading-tight font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-3xl">
          {value}
        </div>
      )}
      <div
        className={cn(
          "mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs",
          coloured ? "text-white/70" : "text-muted-foreground",
        )}
      >
        {trend ? (
          <span
            className={cn(
              "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold",
              coloured
                ? "bg-white/15 text-white"
                : trend.value >= 0
                  ? "bg-success/10 text-success"
                  : "bg-destructive/10 text-destructive",
            )}
          >
            {trend.value >= 0 ? "▲" : "▼"} {Math.abs(trend.value).toFixed(1)}
            {trend.suffix ?? "%"}
          </span>
        ) : null}
        {hint != null && hint !== false ? <span className="min-w-0 break-words">{hint}</span> : null}
      </div>
    </div>
  );
}
