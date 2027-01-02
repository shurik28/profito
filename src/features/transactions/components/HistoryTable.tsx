import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Plus,
  ArrowUpRight,
  History,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { ASSET_CATEGORIES, type AssetCategoryId } from "@/features/portfolio/categories";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useCurrency } from "@/hooks/use-profile";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { cn } from "@/shared/lib/utils";
import { useTranslation } from "@/shared/i18n";
import {
  deleteHistoryEntry,
  updateHistoryEntry,
  getRatesTo,
  listHistory,
  type HistoryEntry,
} from "../services/transactions";
import { useIsAdmin } from "../hooks/use-is-admin";

type Flow = "income" | "added" | "out" | "neutral";

/**
 * How an operation moves money for the owner: top-ups and newly added assets are money put in
 * (+), withdrawals are money taken out (−), and buying or selling one asset for another inside
 * the portfolio is neutral (no sign).
 */
function flowOf(r: HistoryEntry): Flow {
  const label = r.label.toLowerCase();
  if (r.txType === "added") return "added";
  if (r.txType === "invest_buy") return label === "top_up" ? "added" : "neutral";
  if (r.txType === "invest_sell") return label === "withdraw" ? "out" : "neutral";
  return r.kind === "income" ? "income" : "out";
}

const FILTERS = ["all", "income", "expense"] as const;

type HistoryTableProps = {
  /** Show only one section (e.g. Crypto). Hides the category picker. */
  category?: AssetCategoryId;
  /** Compact preview: latest N operations, no filters or editing, link to the full list. */
  limit?: number;
};

export function HistoryTable({ category: fixedCategory, limit }: HistoryTableProps = {}) {
  const preview = limit !== undefined;
  const { t, bcp47 } = useTranslation();
  const { signed: formatSignedMoney, money: formatMoney } = useMoneyFormat();
  const profileCurrency = useCurrency();
  const { currency: target } = useDisplayCurrency();
  const qc = useQueryClient();
  const isAdmin = useIsAdmin();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [pickedCategory, setCategory] = useState<AssetCategoryId | "all">("all");
  const category = fixedCategory ?? pickedCategory;
  const [toEdit, setToEdit] = useState<HistoryEntry | null>(null);
  const [draft, setDraft] = useState({ amount: "", date: "", notes: "" });
  const [toDelete, setToDelete] = useState<HistoryEntry | null>(null);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["history", profileCurrency],
    queryFn: () => listHistory(profileCurrency),
  });
  const currencies = [...new Set((rows ?? []).map((r) => r.currency))];
  const { data: rates } = useQuery({
    queryKey: ["history-rates", currencies.sort().join(","), target],
    queryFn: () => getRatesTo(currencies, target),
    enabled: currencies.length > 0,
    staleTime: 60 * 60_000,
  });
  /** Amount in the display currency, or null when no rate is available. */
  const converted = (r: HistoryEntry) => {
    const rate = r.currency.toUpperCase() === target ? 1 : rates?.[r.currency.toUpperCase()];
    return rate === undefined ? null : r.amount * rate;
  };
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

  const edit = useMutation({
    mutationFn: (e: HistoryEntry) =>
      updateHistoryEntry(e, {
        amount: Number(draft.amount),
        occurredOn: draft.date,
        notes: draft.notes.trim() || null,
      }),
    onSuccess: () => {
      toast.success(t("hist.saved"));
      setToEdit(null);
      void qc.invalidateQueries({ queryKey: ["history"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const startEdit = (r: HistoryEntry) => {
    setDraft({ amount: String(r.amount), date: r.occurredOn, notes: r.notes ?? "" });
    setToEdit(r);
  };

  const propertyName = (id: string | null) =>
    dash?.properties.find((p) => p.id === id)?.name ?? "—";
  const filtered = (rows ?? []).filter(
    (r) =>
      (filter === "all" || r.kind === filter) && (category === "all" || r.category === category),
  );
  const visible = preview ? filtered.slice(0, limit) : filtered;
  const usedCategories = ASSET_CATEGORIES.filter((c) =>
    (rows ?? []).some((r) => r.category === c.id),
  );

  const entryTitle = (r: HistoryEntry) => {
    const what = r.assetName ?? r.label;
    const label = r.label.toLowerCase();
    if (r.txType === "invest_buy" && label === "top_up") return `${t("hist.added")} · ${what}`;
    if (r.txType === "invest_sell" && label === "withdraw")
      return `${t("hist.withdraw")} · ${what}`;
    if (r.txType === "invest_buy") return `${t("hist.buy")} · ${r.label}`;
    if (r.txType === "invest_sell") return `${t("hist.sell")} · ${r.label}`;
    if (r.txType === "added") return `${t("hist.added")} · ${what}`;
    return r.label;
  };

  if (isLoading)
    return (
      <Skeleton className={preview ? "h-48 w-full rounded-card" : "h-96 w-full rounded-card"} />
    );

  return (
    <div className="space-y-4">
      {!preview && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label={t("hist.filter")}
        >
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
          {!fixedCategory && (
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AssetCategoryId | "all")}
              aria-label={t("hist.category")}
              className="rounded-full bg-muted px-3 py-1.5 text-sm font-semibold text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">{t("hist.allCategories")}</option>
              {usedCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {t(c.labelKey)}
                </option>
              ))}
            </select>
          )}
          {!isAdmin && (
            <span className="ml-auto text-xs text-muted-foreground">{t("hist.readOnly")}</span>
          )}
        </div>
      )}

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
            const flow = flowOf(r);
            const Icon =
              flow === "income"
                ? ArrowDownLeft
                : flow === "added"
                  ? Plus
                  : flow === "out"
                    ? ArrowUpRight
                    : ArrowLeftRight;
            const shown = converted(r) ?? r.amount;
            const shownCurrency = converted(r) === null ? r.currency : target;
            return (
              <li key={`${r.source}-${r.id}`} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full",
                    flow === "income"
                      ? "bg-success/15 text-success"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold capitalize">{entryTitle(r)}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {new Date(r.occurredOn).toLocaleDateString()} ·{" "}
                    {r.assetName ?? propertyName(r.propertyId)}
                    <span className="sm:hidden"> · {t(cat.labelKey)}</span>
                  </p>
                </div>
                <span
                  className="hidden shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold sm:inline-flex"
                  style={{ color: cat.color }}
                >
                  <cat.icon className="size-3.5" />
                  {t(cat.labelKey)}
                </span>
                <div className="shrink-0 text-right">
                  <p
                    className={cn(
                      "text-sm font-semibold tabular-nums",
                      flow === "income" ? "text-success" : "text-foreground",
                    )}
                  >
                    {flow === "neutral"
                      ? formatMoney(shown, shownCurrency, bcp47)
                      : formatSignedMoney(flow === "out" ? -shown : shown, shownCurrency, bcp47)}
                  </p>
                  {converted(r) !== null && r.currency.toUpperCase() !== target && (
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {formatSignedMoney(r.amount, r.currency, bcp47).replace(/^[+−]/, "")}
                    </p>
                  )}
                </div>
                {isAdmin && !preview && r.source !== "assets" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("hist.edit")}
                    onClick={() => startEdit(r)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                )}
                {isAdmin && !preview && r.source !== "assets" && (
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

      {preview && filtered.length > 0 && (
        <Link
          to="/history"
          className="block rounded-2xl bg-muted px-4 py-3 text-center text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          {t("hist.seeAll")}
        </Link>
      )}

      <Dialog open={!!toEdit} onOpenChange={(o) => !o && setToEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("hist.editTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="h-amount">{t("hist.amount")}</Label>
              <Input
                id="h-amount"
                type="number"
                min="0"
                step="0.01"
                value={draft.amount}
                onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-date">{t("hist.date")}</Label>
              <Input
                id="h-date"
                type="date"
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-notes">{t("hist.notes")}</Label>
              <Input
                id="h-notes"
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setToEdit(null)}>
              {t("hist.cancel")}
            </Button>
            <Button
              disabled={edit.isPending || !(Number(draft.amount) >= 0) || !draft.date}
              onClick={() => toEdit && edit.mutate(toEdit)}
            >
              {t("hist.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
