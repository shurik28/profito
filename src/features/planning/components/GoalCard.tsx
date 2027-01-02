import { Archive, Pause, Pencil, Play } from "lucide-react";
import { Money } from "@/components/shared/Money";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { Goal } from "@/shared/contracts";
import { evaluateGoal } from "@/features/analytics/logic/forecast";
import { useTranslation } from "@/shared/i18n";
import { formatDate } from "@/shared/i18n/utils";
import { cn } from "@/shared/lib/utils";

const STATUS_STYLE = {
  reached: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  on_track: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  behind: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  no_date: "bg-muted text-muted-foreground",
  unreachable: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
} as const;

export function GoalCard({
  goal,
  capital,
  onEdit,
  onArchive,
  onContribute,
  onTogglePause,
}: {
  goal: Goal;
  /** Total capital today (USD). */
  capital: number;
  onEdit: () => void;
  onArchive: () => void;
  onContribute: () => void;
  onTogglePause: () => void;
}) {
  const { t, locale } = useTranslation();
  // Freedom goals follow the whole capital; every other goal follows its own saved money.
  const saved = goal.kind === "freedom" ? capital : goal.saved;
  const paused = goal.paused_at !== null;
  const p = evaluateGoal(
    {
      target: goal.target_amount,
      targetDate: goal.target_date,
      monthly: goal.monthly_contribution,
      annualReturnPct: goal.expected_return_pct,
    },
    saved,
  );

  return (
    <div className="surface-card space-y-4 rounded-3xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">{goal.name}</p>
          <p className="text-xs text-muted-foreground">{t(`planning.kind.${goal.kind}` as const)}</p>
          {goal.notes && <p className="mt-1 text-sm text-muted-foreground">{goal.notes}</p>}
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-xs font-medium",
            paused ? "bg-muted text-muted-foreground" : STATUS_STYLE[p.status],
          )}
        >
          {paused ? t("planning.status.paused") : t(`planning.status.${p.status}` as const)}
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <Money value={Math.min(saved, goal.target_amount)} className="font-semibold" />
          <span className="text-muted-foreground">
            <Money value={goal.target_amount} />
          </span>
        </div>
        <Progress value={Math.round(p.progress * 100)} />
        <p className="text-xs text-muted-foreground">
          {t("planning.progress", { pct: Math.round(p.progress * 100) })}
        </p>
      </div>

      {p.status !== "reached" && p.reachedOn && (
        <p className="text-sm">
          {t("planning.eta", { date: formatDate(p.reachedOn, locale) })}
        </p>
      )}
      {p.status === "unreachable" && <p className="text-sm">{t("planning.unreachable")}</p>}
      {p.status === "behind" && p.extraMonthlyNeeded > 0 && (
        <p className="text-sm">
          {t("planning.extra")} <Money value={p.extraMonthlyNeeded} className="font-semibold" />
        </p>
      )}

      <div className="flex items-center justify-end gap-1">
        {goal.kind !== "freedom" && (
          <Button variant="secondary" size="sm" className="mr-auto rounded-xl" onClick={onContribute}>
            {t("planning.contribute")}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={t("planning.edit")}>
          <Pencil className="size-4" />
        </Button>
        {goal.kind !== "freedom" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onTogglePause}
            aria-label={paused ? t("planning.resume") : t("planning.pause")}
          >
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onArchive} aria-label={t("planning.archive")}>
          <Archive className="size-4" />
        </Button>
      </div>
    </div>
  );
}
