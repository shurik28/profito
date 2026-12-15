import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, History, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Money } from "@/components/shared/Money";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getDashboard } from "@/features/dashboard/services/dashboard";
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";
import { cn } from "@/shared/lib/utils";
import { useTranslation } from "@/shared/i18n";
import { deleteHistoryEntry, listHistory, type HistoryEntry } from "../services/transactions";
import { useIsAdmin } from "../hooks/use-is-admin";

const FILTERS = ["all", "income", "expense"] as const;

export function HistoryTable() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const isAdmin = useIsAdmin();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [toDelete, setToDelete] = useState<HistoryEntry | null>(null);

  const { data: rows, isLoading } = useQuery({ queryKey: ["history"], queryFn: listHistory });
  const { data: dash } = useQuery({ queryKey: ["dashboard"], queryFn: getDashboard });

  const remove = useMutation({
    mutationFn: deleteHistoryEntry,
    onSuccess: () => {
      toast.success(t("hist.deleted"));
      setToDelete(null);
      void qc.invalidateQueries({ queryKey: ["history"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const propertyName = (id: string | null) =>
    dash?.properties.find((p) => p.id === id)?.name ?? "—";
  const visible = (rows ?? []).filter((r) => filter === "all" || r.kind === filter);

  if (isLoading) return <Skeleton className="h-96 w-full rounded-card" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("hist.filter")}>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-200",
              filter === f
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`hist.filter.${f}` as const)}
          </button>
        ))}
        {!isAdmin && (
          <span className="ml-auto text-xs text-muted-foreground">{t("hist.readOnly")}</span>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<History className="size-5" />}
          title={t("hist.emptyTitle")}
          description={t("hist.emptyBody")}
        />
      ) : (
        <ul className="surface-card divide-y divide-border/50 overflow-hidden rounded-card">
          {visible.map((r) => {
            const cat = ASSET_CATEGORIES.find((c) => c.id === r.category)!;
            const Icon = r.kind === "income" ? ArrowDownLeft : ArrowUpRight;
            return (
              <li key={`${r.source}-${r.id}`} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full",
                    r.kind === "income"
                      ? "bg-success/15 text-success"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold capitalize">{r.label}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {new Date(r.occurredOn).toLocaleDateString()} · {t(cat.labelKey)} ·{" "}
                    {propertyName(r.propertyId)}
                  </p>
                </div>
                <Money
                  value={r.kind === "income" ? r.amount : -r.amount}
                  signed
                  className="text-sm font-semibold"
                />
                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("hist.delete")}
                    onClick={() => setToDelete(r)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("hist.confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("hist.confirmBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("hist.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => toDelete && remove.mutate(toDelete)}>
              {t("hist.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
