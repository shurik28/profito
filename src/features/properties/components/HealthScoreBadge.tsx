import { cn } from "@/shared/lib/utils";
import { Activity } from "lucide-react";
import type { HealthLabel } from "@/features/analytics/logic/health";
import { useTranslation } from "@/shared/i18n";

const STYLES: Record<HealthLabel, string> = {
  strong: "bg-success/10 text-success ring-success/20",
  stable: "bg-primary/10 text-primary ring-primary/20",
  moderate: "bg-warning/10 text-warning ring-warning/20",
  attention: "bg-destructive/10 text-destructive ring-destructive/20",
};

export function HealthScoreBadge({
  label,
  score,
  size = "sm",
  showIcon = true,
}: {
  label: HealthLabel;
  score?: number;
  size?: "sm" | "md";
  showIcon?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium ring-1 shadow-none",
        STYLES[label],
        size === "md" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-[11px]",
      )}
    >
      {showIcon && <Activity className={size === "md" ? "size-3.5" : "size-3"} />}
      {t(`health.${label}`)}
      {typeof score === "number" && <span className="opacity-70">· {score}</span>}
    </span>
  );
}
