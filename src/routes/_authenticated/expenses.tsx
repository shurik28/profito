import { AddButton } from "@/components/shared/AddButton";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { RealEstateTabs } from "@/features/properties/components/RealEstateTabs";
import { TopBar } from "@/components/shared/TopBar";
import { SectionCard } from "@/components/shared/SectionCard";
import { ExpenseFormDialog } from "@/features/expenses/components/ExpenseFormDialog";
import { RecurringExpensesList } from "@/features/expenses/components/RecurringExpensesList";
import { Money } from "@/components/shared/Money";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  EXPENSE_CATEGORIES,
  listExpenses,
  deleteExpense,
  type ExpenseCategory,
} from "@/features/expenses/services/expenses";
import { listProperties } from "@/features/properties/services/properties";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: () => ({ meta: [{ title: "Expenses — Profito" }] }),
  component: ExpensesPage,
});

function ExpensesPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState<"all" | ExpenseCategory>("all");
  const [propertyFilter, setPropertyFilter] = useState<string>("all");

  const { data: properties = [] } = useQuery({ queryKey: ["properties"], queryFn: listProperties });
  const { data: expenses, isLoading } = useQuery({
    queryKey: ["expenses"],
    queryFn: () => listExpenses(),
  });

  const filtered = useMemo(() => {
    return (expenses ?? []).filter((e) => {
      if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
      if (propertyFilter !== "all" && e.property_id !== propertyFilter) return false;
      return true;
    });
  }, [expenses, categoryFilter, propertyFilter]);

  const total = filtered.reduce((s, e) => s + Number(e.amount), 0);

  const remove = useMutation({
    mutationFn: deleteExpense,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(t("toast.expenseRemoved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <TopBar
        title={t("dash.expenses")}
        description={t("dash.expensesDesc")}
        action={<ExpenseFormDialog trigger={<AddButton />} />}
      />
      <RealEstateTabs />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <SectionCard title={t("dash.total")}>
            <Money value={total} className="text-2xl font-semibold" />
            <p className="mt-1 text-xs text-muted-foreground">
              {filtered.length} {t("dash.entries")}
            </p>
          </SectionCard>
          <div className="rounded-2xl border bg-card p-4 ring-1 ring-black/[0.02] sm:col-span-2 dark:ring-white/[0.04]">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs text-muted-foreground">{t("dash.category")}</label>
                <Select
                  value={categoryFilter}
                  onValueChange={(v) => setCategoryFilter(v as typeof categoryFilter)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("dash.allCategories")}</SelectItem>
                    {EXPENSE_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c.charAt(0).toUpperCase() + c.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">{t("dash.property")}</label>
                <Select value={propertyFilter} onValueChange={setPropertyFilter}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("dash.allProps")}</SelectItem>
                    {properties.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        <RecurringExpensesList />

        <SectionCard title={t("dash.activity")} bodyClassName="p-0">
          {isLoading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Receipt className="size-5" />}
                title={t("dash.noExpensesFound")}
                description={t("dash.noExpensesFoundDesc")}
              />
            </div>
          ) : (
            <ul className="divide-y">
              {filtered.map((e) => {
                const p = properties.find((x) => x.id === e.property_id);
                return (
                  <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium capitalize">{e.category}</span>
                        {e.expense_type === "capital" && (
                          <Badge variant="outline" className="text-[10px]">
                            Investment
                          </Badge>
                        )}
                        {e.recurring && (
                          <Badge variant="secondary" className="text-[10px]">
                            {e.frequency ?? "recurring"}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {new Date(e.spent_on).toLocaleDateString()} ·{" "}
                        {p?.name ?? t("dash.unassigned")}
                        {e.notes ? ` · ${e.notes}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Money value={-Number(e.amount)} signed />
                      <ExpenseFormDialog
                        expense={e}
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground"
                            aria-label="Edit expense"
                          >
                            <Pencil className="size-4" />
                          </Button>
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive"
                        onClick={() => remove.mutate(e.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </main>
    </>
  );
}
