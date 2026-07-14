import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, PauseCircle, PlayCircle, CalendarClock, Receipt } from "lucide-react";
import { toast } from "sonner";

import { SectionCard } from "@/components/shared/SectionCard";
import { Money } from "@/components/shared/Money";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listRecurringExpenses,
  updateRecurringExpense,
  deleteRecurringExpense,
} from "@/features/expenses/services/expenses";
import { listProperties } from "@/features/properties/services/properties";
import { cn } from "@/shared/lib/utils";
import { useTranslation } from "@/shared/i18n";

export function RecurringExpensesList() {
  const qc = useQueryClient();
  const { t } = useTranslation();

  const { data: properties = [] } = useQuery({ queryKey: ["properties"], queryFn: listProperties });
  const { data: recurring = [], isLoading } = useQuery({
    queryKey: ["recurring_expenses"],
    queryFn: () => listRecurringExpenses(),
  });

  const toggleStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "active" | "paused" }) => {
      return updateRecurringExpense(id, { status });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recurring_expenses"] });
      qc.invalidateQueries({ queryKey: ["upcoming_expenses"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(t("toast.recurrenceUpdated"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: deleteRecurringExpense,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recurring_expenses"] });
      qc.invalidateQueries({ queryKey: ["upcoming_expenses"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(t("toast.recurrenceDeleted"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <SectionCard title={t("dash.recurringExpenses")} bodyClassName="p-0">
      {isLoading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : recurring.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<CalendarClock className="size-5" />}
            title={t("dash.noRecurring")}
            description={t("dash.noRecurringDesc")}
          />
        </div>
      ) : (
        <ul className="divide-y">
          {recurring.map((e) => {
            const p = properties.find((x) => x.id === e.property_id);
            return (
              <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium capitalize">{e.category}</span>
                    <Badge
                      variant={e.status === "active" ? "default" : "secondary"}
                      className={cn(
                        "text-[10px]",
                        e.status === "active"
                          ? "bg-primary/10 text-primary hover:bg-primary/20"
                          : "",
                      )}
                    >
                      {e.frequency}
                    </Badge>
                    {e.status === "paused" && (
                      <Badge
                        variant="outline"
                        className="text-[10px] text-muted-foreground border-border/50"
                      >
                        {t("dash.paused")}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    {t("dash.started")} {new Date(e.start_date).toLocaleDateString()} ·{" "}
                    {p?.name ?? t("dash.unassigned")}
                    {e.notes ? ` · ${e.notes}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Money value={Number(e.amount)} />
                  <div className="flex items-center gap-1 border-l border-border/50 pl-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-primary"
                      onClick={() =>
                        toggleStatus.mutate({
                          id: e.id,
                          status: e.status === "active" ? "paused" : "active",
                        })
                      }
                      title={
                        e.status === "active"
                          ? t("dash.pauseRecurrence")
                          : t("dash.resumeRecurrence")
                      }
                    >
                      {e.status === "active" ? (
                        <PauseCircle className="size-4" />
                      ) : (
                        <PlayCircle className="size-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-destructive"
                      onClick={() => remove.mutate(e.id)}
                      title={t("dash.deleteRecurrence")}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
