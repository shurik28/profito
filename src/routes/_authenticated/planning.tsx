import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Target } from "lucide-react";
import { toast } from "sonner";
import { TopBar } from "@/components/shared/TopBar";
import { AddButton } from "@/components/shared/AddButton";
import { Money } from "@/components/shared/Money";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Goal } from "@/shared/contracts";
import { usePortfolio } from "@/features/portfolio/hooks/use-portfolio";
import { GoalCard } from "@/features/planning/components/GoalCard";
import { ContributionDialog } from "@/features/planning/components/ContributionDialog";
import { GoalDialog } from "@/features/planning/components/GoalDialog";
import { useGoalMutations, useGoals } from "@/features/planning/hooks/use-goals";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/_authenticated/planning")({
  head: () => ({ meta: [{ title: "Planning — Profito" }] }),
  component: PlanningPage,
});

function PlanningPage() {
  const { t } = useTranslation();
  const { summary } = usePortfolio();
  const goalsQ = useGoals();
  const { archive, pause } = useGoalMutations();
  const [dialog, setDialog] = useState<{ open: boolean; goal: Goal | null }>({
    open: false,
    goal: null,
  });

  const goals = goalsQ.data ?? [];
  const [contribGoal, setContribGoal] = useState<Goal | null>(null);
  const openNew = () => setDialog({ open: true, goal: null });

  return (
    <>
      <TopBar title={t("planning.title")} action={<AddButton onClick={openNew} />} />
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-8 sm:px-6">
        <div className="surface-card rounded-3xl p-5">
          <p className="text-sm text-muted-foreground">{t("planning.capitalNow")}</p>
          <Money value={summary.totalValue} className="text-3xl font-semibold" />
          <p className="mt-2 text-xs text-muted-foreground">{t("planning.note")}</p>
        </div>

        {goalsQ.isLoading ? (
          <Skeleton className="h-40 rounded-3xl" />
        ) : goals.length === 0 ? (
          <EmptyState
            icon={<Target className="size-5" />}
            title={t("planning.empty.title")}
            description={t("planning.empty.desc")}
            action={<Button onClick={openNew}>{t("planning.add")}</Button>}
          />
        ) : (
          goals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              capital={summary.totalValue}
              onEdit={() => setDialog({ open: true, goal: g })}
              onTogglePause={() =>
                pause.mutate(
                  { id: g.id, paused: g.paused_at === null },
                  { onError: () => toast.error(t("planning.error")) },
                )
              }
              onContribute={() => setContribGoal(g)}
              onArchive={() =>
                archive.mutate(g.id, { onError: () => toast.error(t("planning.error")) })
              }
            />
          ))
        )}
      </div>
      <ContributionDialog goal={contribGoal} onClose={() => setContribGoal(null)} />
      <GoalDialog
        open={dialog.open}
        goal={dialog.goal}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </>
  );
}
