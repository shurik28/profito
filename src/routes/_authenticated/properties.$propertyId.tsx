import { HIDDEN_AMOUNT, useHideBalances } from "@/hooks/use-hide-balances";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  Pencil,
  Plus,
  Trash2,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Info,
  Calendar,
  Home,
  Maximize2,
  DollarSign,
  Briefcase,
  Layers,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Percent,
  Compass,
  Camera,
  ImagePlus,
  Loader2,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import { useMemo, useState } from "react";

import { TopBar } from "@/components/shared/TopBar";
import { SectionCard } from "@/components/shared/SectionCard";
import { RentToCardSetting } from "@/features/rent/components/RentToCardSetting";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { Money } from "@/components/shared/Money";
import { PropertyFormDialog } from "@/features/properties/components/PropertyFormDialog";
import {
  PropertyPhotoGallery,
  PhotoUploadButton,
} from "@/features/properties/components/PropertyPhotoGallery";
import {
  UpdateRentDialog,
  type RentPeriod,
} from "@/features/properties/components/UpdateRentDialog";
import { HealthScoreBadge } from "@/features/properties/components/HealthScoreBadge";
import { PropertyCompleteness } from "@/features/properties/components/PropertyCompleteness";
import { ExpenseFormDialog } from "@/features/expenses/components/ExpenseFormDialog";
import { IncomeVsExpenseChart } from "@/features/analytics/components/charts/IncomeVsExpenseChart";
import { MarketRentHelper } from "@/features/properties/components/MarketRentHelper";
import { ActivityTimeline } from "@/features/dashboard/components/ActivityTimeline";
import { UpdatePropertyValueDialog } from "@/features/properties/components/UpdatePropertyValueDialog";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useTranslation, t } from "@/shared/i18n";

import {
  deleteProperty,
  getProperty,
  USAGE_STATUS_LABELS,
  type UsageStatus,
  addPhotosToProperty,
  updateProperty,
  getActiveRent,
  effectiveRentPeriods,
  isNotRentable,
} from "@/features/properties/services/properties";
import {
  listExpenses,
  getUpcomingExpenses,
  type Expense,
} from "@/features/expenses/services/expenses";
import { listIncome, createIncome } from "@/features/expenses/services/income";
import { listEvents } from "@/features/dashboard/services/events";
import { listTenantsByProperty } from "@/features/tenants/services/tenants";
import { TenantFormDialog } from "@/features/tenants/components/TenantFormDialog";
import { User } from "lucide-react";
import { getMortgageByProperty } from "@/features/properties/services/mortgages";
import { getDashboard } from "@/features/dashboard/services/dashboard";
import {
  roi as roiFn,
  capRate as capRateFn,
  paybackPeriod,
  irr as irrFn,
} from "@/features/analytics/logic/finance";
import { computeHealth, dataCompletenessPct } from "@/features/analytics/logic/health";
import { usePropertyPhoto } from "@/features/properties/hooks/use-property-photo";
import { investedCapital, isInvestmentExpense } from "@/features/analytics/logic/investment";
import { formatPercent } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

export const Route = createFileRoute("/_authenticated/properties/$propertyId")({
  head: () => ({ meta: [{ title: "Property — Profito" }] }),
  component: PropertyDetailPage,
});

function QuickPhotoDialog({
  property,
  open,
  onOpenChange,
}: {
  property: NonNullable<
    Awaited<ReturnType<typeof import("@/features/properties/services/properties").getProperty>>
  >;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const qc = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const valid = Array.from(fileList).filter(
      (f) => f.type.startsWith("image/") && f.size <= 1024 * 1024,
    );
    const rejected = Array.from(fileList).filter(
      (f) => !f.type.startsWith("image/") || f.size > 1024 * 1024,
    );
    if (rejected.length) toast.error(t("toast.imgSize"));
    if (!valid.length) return;
    setFiles((prev) => [...prev, ...valid]);
    const urls = valid.map((f) => URL.createObjectURL(f));
    setPreviews((prev) => [...prev, ...urls]);
  };

  const removeFile = (idx: number) => {
    URL.revokeObjectURL(previews[idx]);
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!files.length) throw new Error("Select at least one photo");
      return addPhotosToProperty(property.id, files);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", property.id] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      toast.success(t("toast.photosUploaded"));
      previews.forEach((url) => URL.revokeObjectURL(url));
      setFiles([]);
      setPreviews([]);
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleClose = (v: boolean) => {
    if (uploadMutation.isPending) return;
    if (!v) {
      previews.forEach((url) => URL.revokeObjectURL(url));
      setFiles([]);
      setPreviews([]);
    }
    onOpenChange(v);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImagePlus className="size-4 text-primary" />
            {t("dialog.addPhotos")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <label className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border/60 bg-muted/30 p-8 cursor-pointer hover:bg-muted/50 hover:border-primary/40 transition">
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <ImagePlus className="size-8 text-muted-foreground/50" />
            <div className="text-center">
              <p className="text-sm font-medium text-foreground">{t("dialog.clickToSelect")}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{t("dialog.photoLimits")}</p>
            </div>
          </label>

          {previews.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {previews.map((url, idx) => (
                <div
                  key={url}
                  className="relative group aspect-square overflow-hidden rounded-xl border bg-muted"
                >
                  <img src={url} alt="" className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="absolute inset-0 flex items-center justify-center bg-black/35 text-white text-xs font-semibold transition md:bg-black/50 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    {t("dialog.remove")}
                  </button>
                </div>
              ))}
            </div>
          )}

          {files.length > 0 && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ImagePlus className="size-3.5 text-primary" />
              <span>
                <span className="font-semibold text-foreground">{files.length}</span>{" "}
                {files.length === 1 ? t("dialog.photoReady") : t("dialog.photosReady")}
              </span>
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="ghost"
            onClick={() => handleClose(false)}
            disabled={uploadMutation.isPending}
          >
            {t("dialog.cancel")}
          </Button>
          <Button
            onClick={() => uploadMutation.mutate()}
            disabled={!files.length || uploadMutation.isPending}
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                {t("dialog.uploading")}
              </>
            ) : (
              <>
                <ImagePlus className="size-3.5" />
                {files.length === 1 ? t("dialog.savePhoto") : t("dialog.savePhotos")}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PropertyDetailPage() {
  const { propertyId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { t } = useTranslation();

  const [editOpen, setEditOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [updateRentOpen, setUpdateRentOpen] = useState(false);
  const [updateValueOpen, setUpdateValueOpen] = useState(false);
  const [editingRentPeriod, setEditingRentPeriod] = useState<RentPeriod | null>(null);
  const [isRentHistoryExpanded, setIsRentHistoryExpanded] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [expensesModalOpen, setExpensesModalOpen] = useState(false);

  // Queries
  const propertyQ = useQuery({
    queryKey: ["property", propertyId],
    queryFn: () => getProperty(propertyId),
  });
  const expensesQ = useQuery({
    queryKey: ["expenses", { propertyId }],
    queryFn: () => listExpenses({ propertyId }),
  });
  const upcomingExpensesQ = useQuery({
    queryKey: ["upcoming_expenses", { propertyId }],
    queryFn: () => getUpcomingExpenses(propertyId),
  });
  const incomeQ = useQuery({
    queryKey: ["income", { propertyId }],
    queryFn: () => listIncome(propertyId),
  });
  const mortgageQ = useQuery({
    queryKey: ["mortgage", propertyId],
    queryFn: () => getMortgageByProperty(propertyId),
  });
  const dashboardQ = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });
  const tenantsQ = useQuery({
    queryKey: ["tenants", { propertyId }],
    queryFn: () => listTenantsByProperty(propertyId),
  });
  const activeTenant = tenantsQ.data?.find((t) => t.status === "active");

  const eventsQ = useQuery({
    queryKey: ["events", propertyId],
    queryFn: () => listEvents({ propertyId, important_only: true }),
  });

  const remove = useMutation({
    mutationFn: () => deleteProperty(propertyId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      toast.success(t("toast.propDeleted"));
      navigate({ to: "/properties" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const property = propertyQ.data;
  const { data: photoUrl } = usePropertyPhoto(property?.photo_url);

  const rentPeriods = useMemo(() => {
    let rp: Array<{ amount: number; startDate: string; endDate?: string | null }> = [];
    if (!property || isNotRentable(property.usage_status)) return rp;
    try {
      const meta =
        typeof property.metadata === "string" ? JSON.parse(property.metadata) : property.metadata;
      if (meta && Array.isArray(meta.rentPeriods)) rp = meta.rentPeriods;
    } catch {
      // ignore
    }
    const shouldEstimate = !property.usage_status || property.usage_status === "rented";
    if (rp.length === 0 && property.estimated_monthly_rent && shouldEstimate) {
      const startDate =
        property.rental_start_date ||
        property.purchase_date ||
        new Date(property.created_at).toISOString().slice(0, 10);
      rp = [
        {
          amount: property.estimated_monthly_rent,
          startDate: startDate,
          endDate: null,
        },
      ];
    }
    return rp;
  }, [property]);

  // Statistics calculation (last 90 days averaged to monthly)
  const stats = useMemo(() => {
    const now = new Date();
    const ninety = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());

    const recentIncome = (incomeQ.data ?? []).filter((i) => new Date(i.received_on) >= ninety);
    const recentExp = (expensesQ.data ?? []).filter(
      (e) => new Date(e.spent_on) >= ninety && !isInvestmentExpense(e, property),
    );

    const activeMonths = new Set<string>();
    const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    recentIncome.forEach((i) => activeMonths.add(monthKey(new Date(i.received_on))));
    recentExp.forEach((e) => activeMonths.add(monthKey(new Date(e.spent_on))));

    const divisor = Math.max(1, activeMonths.size);

    let monthlyIncome = 0;
    if (rentPeriods.length > 0) {
      monthlyIncome = property ? getActiveRent(property) : 0;
    } else {
      monthlyIncome = recentIncome.reduce((s, i) => s + Number(i.amount), 0) / divisor;
    }

    const monthlyExpenses = recentExp.reduce((s, e) => s + Number(e.amount), 0) / divisor;

    const cashFlow = monthlyIncome - monthlyExpenses;
    const hasRecentIncome = recentIncome.length > 0;

    return { monthlyIncome, monthlyExpenses, cashFlow, hasRecentIncome };
  }, [incomeQ.data, expensesQ.data, property, rentPeriods]);

  const invested = useMemo(
    () => (property ? investedCapital(property, expensesQ.data ?? []) : 0),
    [property, expensesQ.data],
  );

  const currentValue = useMemo(() => {
    return Number(
      property?.estimated_value ?? property?.current_value ?? property?.purchase_price ?? 0,
    );
  }, [property]);

  const roi = useMemo(() => {
    return roiFn({ annualNetCashFlow: stats.cashFlow * 12, totalInvested: invested });
  }, [stats.cashFlow, invested]);

  const health = useMemo(() => {
    return property
      ? computeHealth({
          property,
          monthlyIncome: stats.monthlyIncome,
          monthlyExpenses: stats.monthlyExpenses,
          hasRecentIncome: stats.hasRecentIncome,
          expenseEntriesCount: expensesQ.data?.length ?? 0,
          invested,
        })
      : null;
  }, [property, stats, expensesQ.data, invested]);

  const completeness = useMemo(() => {
    return property ? dataCompletenessPct(property) : 100;
  }, [property]);

  // Collapsible Advanced Finance calculations
  const capRate = useMemo(() => {
    return capRateFn({
      annualNetOperatingIncome: (stats.monthlyIncome - stats.monthlyExpenses) * 12,
      currentValue,
    });
  }, [stats.monthlyIncome, stats.monthlyExpenses, currentValue]);

  const payback = useMemo(() => {
    return paybackPeriod({
      totalInvested: invested,
      annualNetCashFlow: stats.cashFlow * 12,
    });
  }, [invested, stats.cashFlow]);

  // Growth is the change in value against what the property was bought for. Money spent on
  // repairs or design is an investment (it raises "invested", used for ROI) and must not
  // count as a loss in value.
  const purchasePrice = Number(property?.purchase_price ?? 0);
  const appreciation = useMemo(() => {
    return invested > 0 ? ((currentValue - invested) / invested) * 100 : 0;
  }, [currentValue, invested]);

  const irrValue = useMemo(() => {
    const annualCF = stats.cashFlow * 12;
    const irrCashFlows = [-invested];
    for (let y = 1; y <= 10; y++) irrCashFlows.push(annualCF);
    irrCashFlows[10] += currentValue;
    return irrFn({ cashFlows: irrCashFlows });
  }, [invested, stats.cashFlow, currentValue]);

  // 12-Month Trend calculation
  const trend = useMemo(() => {
    const months: { key: string; label: string; income: number; expenses: number }[] = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: d.toLocaleDateString(undefined, { month: "short" }),
        income: 0,
        expenses: 0,
      });
    }
    const idx = new Map(months.map((m, i) => [m.key, i] as const));

    if (rentPeriods.length > 0) {
      months.forEach((b) => {
        const activePeriod = rentPeriods.find((rp) => {
          const start = rp.startDate.slice(0, 7);
          const end = rp.endDate ? rp.endDate.slice(0, 7) : null;
          return b.key >= start && (!end || b.key <= end);
        });
        if (activePeriod) {
          b.income += activePeriod.amount;
        }
      });
    } else {
      for (const i of incomeQ.data ?? []) {
        const d = new Date(i.received_on);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const j = idx.get(k);
        if (j !== undefined) months[j].income += Number(i.amount);
      }
    }
    for (const e of expensesQ.data ?? []) {
      if (isInvestmentExpense(e, property)) continue;
      const d = new Date(e.spent_on);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const j = idx.get(k);
      if (j !== undefined) months[j].expenses += Number(e.amount);
    }
    return months.map((m) => ({ month: m.label, income: m.income, expenses: m.expenses }));
  }, [incomeQ.data, expensesQ.data, rentPeriods, property]);

  const rentalMetrics = useMemo(() => {
    let startingRent = 0;
    if (rentPeriods.length > 0) {
      const sorted = [...rentPeriods].sort((a, b) => a.startDate.localeCompare(b.startDate));
      startingRent = sorted[0].amount;
    }
    const currentRent = property ? getActiveRent(property) : 0;
    const diff = currentRent - startingRent;
    const growthPct = startingRent > 0 ? (diff / startingRent) * 100 : 0;
    return { startingRent, currentRent, diff, growthPct };
  }, [rentPeriods, property]);

  const expenseMetrics = useMemo(() => {
    const now = new Date();
    const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

    const last12m = (expensesQ.data ?? []).filter((e) => new Date(e.spent_on) >= twelveMonthsAgo);
    const totalLast12m = last12m.reduce((sum, e) => sum + Number(e.amount), 0);

    const categories = new Map<string, number>();
    last12m.forEach((e) => {
      const cat = e.category || "other";
      categories.set(cat, (categories.get(cat) || 0) + Number(e.amount));
    });

    const categoryList = Array.from(categories.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        pct: totalLast12m > 0 ? (amount / totalLast12m) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const recentExpenses = (expensesQ.data ?? []).slice(0, 6);

    return { totalLast12m, categoryList, recentExpenses };
  }, [expensesQ.data]);

  // Computes premium conversational insights comparing property to portfolio averages and historical months
  const { hidden: balancesHidden } = useHideBalances();
  const intelligenceInsights = useMemo(() => {
    if (!property) return [];
    const shownAmount = (n: number) =>
      balancesHidden ? HIDDEN_AMOUNT : `$${Math.round(n).toLocaleString()}`;
    const list: string[] = [];

    // Insight 1: Cash flow performance
    if (stats.cashFlow > 0) {
      list.push(
        `This property generated a net positive +${shownAmount(stats.cashFlow)} in profit this month.`,
      );
    } else if (stats.cashFlow < 0) {
      list.push(
        `This property registered a temporary deficit of -${shownAmount(Math.abs(stats.cashFlow))} due to recent maintenance outlays.`,
      );
    }

    // Insight 2: Expenses comparison vs previous month
    const now = new Date();
    const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;

    let thisMonthExp = 0;
    let lastMonthExp = 0;

    for (const e of expensesQ.data ?? []) {
      const d = new Date(e.spent_on);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (k === thisMonthKey) thisMonthExp += Number(e.amount);
      if (k === lastMonthKey) lastMonthExp += Number(e.amount);
    }

    if (thisMonthExp > 0 && lastMonthExp > 0) {
      if (thisMonthExp < lastMonthExp) {
        list.push("Expenses were lower than last month, helping expand your cash margins.");
      } else if (thisMonthExp > lastMonthExp) {
        list.push(
          "Expenses are trending higher than last month due to one-off investment expenses.",
        );
      }
    } else if (expensesQ.data && expensesQ.data.length > 0 && thisMonthExp === 0) {
      list.push("No new expenses logged this month. Margins remain healthy and steady.");
    }

    // Insight 3: Portfolio-wide comparison
    if (dashboardQ.data && dashboardQ.data.properties.length > 1) {
      const portfolioAvgRoi = dashboardQ.data.roi;
      if (roi > portfolioAvgRoi) {
        list.push(
          `This asset is performing above your average portfolio ROI of ${formatPercent(portfolioAvgRoi, 1)}.`,
        );
      } else if (roi > 0 && roi <= portfolioAvgRoi) {
        list.push(
          `This property performs slightly below your total portfolio average yield of ${formatPercent(portfolioAvgRoi, 1)}.`,
        );
      } else if (roi > 0) {
        list.push("This property ranks among your main anchors of steady portfolio income.");
      }
    }

    // Default placeholder advice when data is missing
    if (list.length === 0) {
      list.push("Add more details to improve your investment insights and compare performance.");
    }

    return list;
  }, [property, stats, expensesQ.data, dashboardQ.data, roi, balancesHidden]);

  return (
    <>
      <TopBar
        title={property?.name ?? t("dash.propDetail")}
        description={t("dash.premiumOverview")}
        action={
          property && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="surface-card h-11 rounded-xl px-3.5 text-[15px] hover:bg-muted max-sm:w-11 max-sm:px-0"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="size-[18px]" />
                <span className="max-sm:hidden">{t("dash.editProperty")}</span>
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="surface-card size-11 rounded-xl text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-[18px]" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-2xl border-border/60 bg-card">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="font-semibold text-foreground">
                      {t("dash.removePropTitle")}
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-muted-foreground text-sm">
                      {t("dash.removePropDesc")}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="gap-2">
                    <AlertDialogCancel className="rounded-xl border-border/40 hover:bg-secondary">
                      {t("dialog.cancel")}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      className="rounded-xl bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                      onClick={() => remove.mutate()}
                    >
                      {t("dash.delete")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 antialiased">
        {/* Back Button Link */}
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground hover:text-foreground"
        >
          <Link to="/properties">
            <ArrowLeft className="mr-1.5 size-4" /> {t("dash.allProps")}
          </Link>
        </Button>

        {propertyQ.isLoading ? (
          <div className="space-y-6">
            <Skeleton className="h-72 w-full rounded-3xl" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-32 w-full rounded-2xl" />
              <Skeleton className="h-32 w-full rounded-2xl" />
              <Skeleton className="h-32 w-full rounded-2xl" />
            </div>
          </div>
        ) : !property ? (
          <div className="flex h-96 flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 bg-card p-8 text-center">
            <Building2 className="mb-4 size-10 text-muted-foreground/60" />
            <h3 className="text-lg font-semibold">{t("dash.missingDetails")}</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">{t("dash.missingDesc")}</p>
            <Button asChild className="mt-4 rounded-xl" size="sm">
              <Link to="/properties">{t("dash.returnProps")}</Link>
            </Button>
          </div>
        ) : (
          <>
            <PropertyCompleteness
              property={property}
              onAction={(field) => {
                if (field === "photos") setPhotoOpen(true);
                else setEditOpen(true);
              }}
            />

            {/* 1. HERO SECTION */}
            <div className="grid gap-6 lg:grid-cols-12 overflow-hidden rounded-3xl border border-border/50 bg-card p-4 sm:p-5 shadow-sm ring-1 ring-black/[0.01] dark:ring-white/[0.01]">
              {/* Photo Card */}
              <div className="relative aspect-[16/10] lg:col-span-7 overflow-hidden rounded-2xl bg-muted shadow-inner group">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={property.name}
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.01]"
                  />
                ) : (
                  <div className="flex size-full flex-col items-center justify-center bg-muted/80 text-muted-foreground/60">
                    <Building2 className="mb-2 size-12 stroke-[1.2]" />
                    <span className="text-xs">{t("dash.noCoverPhoto")}</span>
                  </div>
                )}

                {/* Upload/Change Photo Button */}
                <div className="absolute bottom-3 right-3 z-10">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-xl h-8 text-xs bg-background/85 shadow-sm backdrop-blur border-border"
                    onClick={() => setPhotoOpen(true)}
                    title={photoUrl ? t("dash.changeCover") : t("dash.addCover")}
                  >
                    <Camera className="size-3.5 mr-1 text-foreground" /> {t("dash.addPhoto")}
                  </Button>
                </div>

                {/* Overlaid Badges */}
                <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur-md border border-white/10",
                      property.usage_status === "rented"
                        ? "bg-success/20 text-success"
                        : "bg-background/85 text-muted-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        property.usage_status === "rented"
                          ? "bg-success animate-pulse"
                          : "bg-muted-foreground/60",
                      )}
                    />
                    {property.usage_status
                      ? USAGE_STATUS_LABELS[property.usage_status]
                      : t("dash.vacancyUnset")}
                  </span>
                </div>

                {health && completeness >= 50 && (
                  <div className="absolute right-3 top-3">
                    <HealthScoreBadge label={health.label} score={health.score} size="md" />
                  </div>
                )}
              </div>

              {/* Core Details Beside Photo */}
              <div className="flex flex-col justify-between space-y-6 lg:col-span-5 lg:pl-2 py-2">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                      {property.property_type || t("dash.asset")}
                    </span>
                    {(property.city || property.country) && (
                      <span className="text-xs text-muted-foreground flex items-center">
                        <Compass className="mr-1 size-3" />
                        {[property.city, property.country].filter(Boolean).join(", ")}
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-foreground leading-tight sm:text-3xl">
                    {property.name}
                  </h1>
                  {property.notes && (
                    <p className="text-xs text-muted-foreground/90 font-light leading-relaxed max-w-md mt-2">
                      {property.notes}
                    </p>
                  )}
                </div>

                {/* Primary Investment Numbers */}
                <div className="space-y-4 border-t border-b border-border/40 py-5">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t("dash.purchasePrice")}
                    </div>
                    <div className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl tabular-nums">
                      <Money value={purchasePrice} />
                    </div>
                  </div>

                  <hr className="border-border/40" />

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Purchase + CapEx
                      </div>
                      <div className="mt-1 text-lg font-medium tracking-tight text-foreground tabular-nums">
                        <Money value={invested} />
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t("dash.currentValue")}
                      </div>
                      <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                        <span className="text-lg font-medium tracking-tight text-foreground tabular-nums">
                          <Money value={currentValue} />
                        </span>
                        <span
                          className={cn(
                            "text-xs font-semibold tabular-nums",
                            appreciation > 0
                              ? "text-success"
                              : appreciation < 0
                                ? "text-destructive"
                                : "text-muted-foreground",
                          )}
                        >
                          {appreciation > 0 ? "+" : ""}
                          <Money value={currentValue - invested} /> ({appreciation > 0 ? "+" : ""}
                          {formatPercent(appreciation, 1)})
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Active Tenant or Add Tenant */}
                <div className="pt-2">
                  {activeTenant ? (
                    <div className="flex items-center justify-between rounded-xl bg-success/10 px-3 py-2 border border-success/20">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-success/20">
                          <User className="size-3.5 text-success" />
                        </div>
                        <span className="text-xs font-medium text-success dark:text-success/90">
                          Орендар:
                        </span>
                      </div>
                      <Link
                        to="/tenants"
                        className="text-xs font-semibold text-success hover:underline dark:text-success/90"
                      >
                        {activeTenant.name}
                      </Link>
                    </div>
                  ) : (
                    <TenantFormDialog
                      trigger={
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full rounded-xl h-9 text-xs border-dashed border-primary/30 hover:border-primary/50 hover:bg-primary/5"
                        >
                          <Plus className="size-3.5 mr-1" /> Додати орендаря
                        </Button>
                      }
                    />
                  )}
                </div>
              </div>
            </div>

            {/* 2. DYNAMIC QUICK INSIGHTS */}
            <div className="rounded-3xl border border-primary/10 bg-primary/5 dark:bg-primary/[0.02] p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="size-4 text-primary animate-pulse" />
                <h3 className="text-sm font-semibold tracking-wide text-foreground">
                  {t("dash.propIntel")}
                </h3>
              </div>
              <ul className="grid gap-2 sm:grid-cols-3">
                {intelligenceInsights.map((insight, idx) => (
                  <li
                    key={idx}
                    className="relative flex items-start gap-2.5 rounded-2xl bg-card border border-border/30 p-3.5 text-xs text-muted-foreground leading-relaxed shadow-sm hover:border-primary/20 transition-all"
                  >
                    <div className="mt-0.5 size-1.5 rounded-full bg-primary shrink-0" />
                    <span>{insight}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. PROPERTY INFORMATION */}
            <div className="space-y-4">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {t("dash.propDetails")}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Spec Card 1: Core Physical */}
                <div className="rounded-2xl border border-border/50 bg-card p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      {t("dash.physChars")}
                    </span>
                    <Home className="size-4 text-muted-foreground/70" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">{t("dash.type")}</span>
                      <span className="font-medium text-foreground capitalize">
                        {property.property_type || t("dash.apartment")}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">{t("dash.areaSize")}</span>
                      <span className="font-medium text-foreground">
                        {property.area_sqm ? (
                          <span className="flex items-center gap-1">
                            <Maximize2 className="size-3 text-muted-foreground/60" />{" "}
                            {property.area_sqm} m²
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic font-normal text-[11px]">
                            {t("dash.unset")}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{t("dash.roomsCount")}</span>
                      <span className="font-medium text-foreground">{property.rooms || "—"}</span>
                    </div>
                  </div>
                </div>

                {/* Spec Card 2: Condition & Age */}
                <div className="rounded-2xl border border-border/50 bg-card p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      {t("dash.renovInterior")}
                    </span>
                    <Layers className="size-4 text-muted-foreground/70" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">{t("dash.condition")}</span>
                      <span className="font-medium text-foreground capitalize">
                        {property.renovation_level
                          ? property.renovation_level.replace("_", " ")
                          : "basic"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">{t("dash.furnished")}</span>
                      <span className="font-medium text-foreground">
                        {property.furnished ? t("dash.fullyFurnished") : t("dash.unfurnished")}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{t("dash.purchaseDate")}</span>
                      <span className="font-medium text-foreground">
                        {property.purchase_date ? (
                          <span className="flex items-center gap-1">
                            <Calendar className="size-3 text-muted-foreground/60" />
                            {new Date(property.purchase_date).toLocaleDateString(undefined, {
                              year: "numeric",
                              month: "short",
                            })}
                          </span>
                        ) : (
                          "—"
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Spec Card 3: Financial Basics */}
                <div className="rounded-2xl border border-border/50 bg-card p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      {t("dash.purchaseProfile")}
                    </span>
                    <DollarSign className="size-4 text-muted-foreground/70" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">{t("dash.purchasePrice")}</span>
                      <span className="font-medium text-foreground">
                        <Money value={Number(property.purchase_price ?? 0)} />
                      </span>
                    </div>
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">{t("dash.renovationCost")}</span>
                      <span className="font-medium text-foreground">
                        <Money value={Number(property.renovation_cost ?? 0)} />
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{t("dash.totalCapital")}</span>
                      <span className="font-semibold text-foreground">
                        <Money value={invested} />
                      </span>
                    </div>
                  </div>
                </div>

                {/* Spec Card 4: Mortgage Tracking */}
                <div className="rounded-2xl border border-border/50 bg-card p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      {t("dash.financingLoan")}
                    </span>
                    <CreditCard className="size-4 text-muted-foreground/70" />
                  </div>
                  {mortgageQ.data ? (
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                        <span className="text-muted-foreground">{t("dash.loanPrincipal")}</span>
                        <span className="font-medium text-foreground">
                          <Money value={Number(mortgageQ.data.principal ?? 0)} />
                        </span>
                      </div>
                      <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                        <span className="text-muted-foreground">{t("dash.interestRate")}</span>
                        <span className="font-medium text-foreground">
                          {mortgageQ.data.interest_rate}%
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{t("dash.payment")}</span>
                        <span className="font-semibold text-primary">
                          <Money value={Number(mortgageQ.data.monthly_payment ?? 0)} />/
                          {t("dash.mo")}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col justify-center flex-1 text-center py-2">
                      <p className="text-[11px] text-muted-foreground leading-normal font-light">
                        {t("dash.mortgageDesc")}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <RentToCardSetting propertyId={propertyId} />

            {/* 2. CAPITAL GROWTH */}
            <div className="space-y-4 mt-8">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {t("dash.capitalGrowth")}
              </h2>

              <div className="grid gap-6 lg:grid-cols-2">
                <SectionCard
                  title={t("dash.assetAppreciation")}
                  description={t("dash.propValEvol")}
                  className="rounded-3xl shadow-sm border border-border/50 flex flex-col justify-between h-full"
                  action={
                    <UpdatePropertyValueDialog
                      property={property}
                      open={updateValueOpen}
                      onOpenChange={setUpdateValueOpen}
                      trigger={
                        <Button size="sm" variant="outline" className="rounded-xl h-8 text-xs">
                          <TrendingUp className="size-3.5 mr-1" /> {t("dash.updateValue")}
                        </Button>
                      }
                    />
                  }
                >
                  <div className="space-y-4 flex-1 flex flex-col justify-center py-2">
                    <div className="grid grid-cols-2 gap-4 border-b border-border/30 pb-4">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                          {t("dash.purchasePrice")}
                        </div>
                        <div className="text-lg font-bold text-foreground mt-0.5 tabular-nums">
                          <Money value={purchasePrice} />
                        </div>
                        {invested > purchasePrice && (
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {t("dash.investedTotal")} <Money value={invested} />
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                          {t("dash.currentValue")}
                        </div>
                        <div className="text-lg font-bold text-foreground mt-0.5 tabular-nums">
                          <Money value={currentValue} />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 mt-2">
                      <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider flex items-center justify-between">
                        <span>{t("dash.growth")}</span>
                      </div>
                      <div
                        className={cn(
                          "text-xl font-bold tabular-nums",
                          appreciation > 0
                            ? "text-success"
                            : appreciation < 0
                              ? "text-destructive"
                              : "text-muted-foreground",
                        )}
                      >
                        {appreciation > 0 ? "+" : ""}
                        <Money value={currentValue - invested} /> (
                        {appreciation > 0 ? "+" : ""}
                        {formatPercent(appreciation, 1)})
                      </div>
                    </div>
                  </div>
                </SectionCard>

                <div className="grid grid-cols-2 gap-4">
                  <KpiCard
                    label={t("dash.roi")}
                    value={formatPercent(roi, 1)}
                    hint={t("dash.roiHint")}
                  />
                  <KpiCard
                    label={t("dash.capRate")}
                    value={formatPercent(capRate, 1)}
                    hint={t("dash.capRateHint")}
                  />
                  <KpiCard
                    label={t("dash.irr")}
                    value={irrValue == null ? "—" : formatPercent(irrValue, 1)}
                    hint={t("dash.irrHint")}
                  />
                  <KpiCard
                    label={t("dash.payback")}
                    value={payback ? `${payback.toFixed(1)} ${t("dash.yrs")}` : "—"}
                    hint={t("dash.paybackHint")}
                  />
                </div>
              </div>
            </div>
            {/* 2. RENTAL SECTION */}
            <div className="space-y-4 mt-8">
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Left: Rental Performance */}
                <div className="flex flex-col h-full">
                  <SectionCard
                    title={t("dash.rentalPerf")}
                    description={t("dash.rentalPerfDesc")}
                    className="flex-1 rounded-3xl shadow-sm border border-border/50"
                    action={
                      <UpdateRentDialog
                        property={property}
                        open={updateRentOpen}
                        onOpenChange={setUpdateRentOpen}
                        trigger={
                          <Button size="sm" variant="outline" className="rounded-xl h-8 text-xs">
                            <Plus className="size-3.5 mr-1" /> {t("dash.updateRent")}
                          </Button>
                        }
                      />
                    }
                  >
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1 flex items-center gap-2">
                          {t("dash.currentRent")}
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2 py-0 text-[10px] font-semibold uppercase tracking-wider",
                              property.usage_status === "rented"
                                ? "bg-success/20 text-success"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {property.usage_status
                              ? USAGE_STATUS_LABELS[property.usage_status]
                              : t("dash.unset")}
                          </span>
                        </div>
                        <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums mt-0.5">
                          <Money value={rentalMetrics.currentRent} />
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1">
                          {t("dash.rentGrowth")}
                        </div>
                        <div className="flex flex-col">
                          <div
                            className={cn(
                              "text-xl font-bold tabular-nums",
                              rentalMetrics.diff >= 0 ? "text-success" : "text-destructive",
                            )}
                          >
                            {rentalMetrics.diff >= 0 ? "+" : ""}
                            <Money value={rentalMetrics.diff} />
                            <span className="text-xs font-normal ml-1">
                              ({rentalMetrics.growthPct >= 0 ? "+" : ""}
                              {rentalMetrics.growthPct.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {t("dash.fromStartingRent")}{" "}
                            <Money value={rentalMetrics.startingRent} />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-5 border-t border-border/40">
                      <MarketRentHelper
                        actualMonthlyRent={rentalMetrics.currentRent}
                        estimatedMonthlyRent={property.estimated_monthly_rent}
                      />
                    </div>
                  </SectionCard>
                </div>

                {/* Right: Rental History */}
                <div className="flex flex-col h-full">
                  <SectionCard
                    title={t("dash.rentalHistory")}
                    description={t("dash.rentalHistoryDesc")}
                    className="flex-1 rounded-3xl border border-border/50 shadow-sm"
                  >
                    {(() => {
                      let periods = effectiveRentPeriods(property);
                      if (periods.length > 0) {
                        const sorted = [...periods].sort((a, b) =>
                          a.startDate.localeCompare(b.startDate),
                        );
                        const filtered: typeof periods = [];
                        for (let i = 0; i < sorted.length; i++) {
                          const current = sorted[i];
                          const prev = filtered[filtered.length - 1];
                          if (prev && Number(current.amount) === Number(prev.amount)) {
                            prev.endDate = current.endDate;
                            continue;
                          }
                          filtered.push({ ...current });
                        }
                        periods = filtered;
                      }

                      if (periods.length === 0 && isNotRentable(property.usage_status)) {
                        return (
                          <div className="rounded-2xl bg-muted/40 px-5 py-8 text-center">
                            <p className="text-sm font-semibold">{t("dash.notRentedYet")}</p>
                            <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
                              {t("dash.notRentedYetBody")}
                            </p>
                          </div>
                        );
                      }

                      if (periods.length === 0) {
                        const startDate =
                          property.rental_start_date ||
                          property.purchase_date ||
                          new Date(property.created_at).toISOString().slice(0, 10);
                        periods = [
                          {
                            id: "initial",
                            amount: property.estimated_monthly_rent || 0,
                            startDate: startDate,
                            endDate: null,
                          },
                        ];
                      }

                      const formatMonth = (dateStr: string | null | undefined) => {
                        if (!dateStr) return "";
                        const d = new Date(dateStr);
                        if (isNaN(d.getTime())) return dateStr;
                        return d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
                      };

                      type TimelineEvent = {
                        date: string;
                        type: "rent_update" | "tenant_in" | "tenant_out";
                        amount?: number;
                        prevAmount?: number;
                        tenant?: any;
                        isFirstPeriod?: boolean;
                      };

                      const historyEvents: TimelineEvent[] = [];

                      // Add rent periods
                      periods.forEach((p, idx) => {
                        const prev = periods[idx - 1];
                        historyEvents.push({
                          date: p.startDate,
                          type: "rent_update",
                          amount: Number(p.amount),
                          prevAmount: prev ? Number(prev.amount) : undefined,
                          isFirstPeriod: !prev,
                        });
                      });

                      // Add tenants
                      for (const t of tenantsQ.data || []) {
                        if (t.lease_start) {
                          historyEvents.push({
                            date: t.lease_start,
                            type: "tenant_in",
                            tenant: t,
                            amount: Number(t.rent_amount || 0),
                          });
                        }
                        if (t.status === "archived" && t.lease_end) {
                          historyEvents.push({
                            date: t.lease_end,
                            type: "tenant_out",
                            tenant: t,
                          });
                        }
                      }

                      // Deduplicate: if a tenant_in event exists with the same date and amount as a rent_update, keep only tenant_in
                      const filteredEvents = historyEvents.filter((ev) => {
                        if (ev.type === "rent_update") {
                          const duplicateTenantIn = historyEvents.find(
                            (e) =>
                              e.type === "tenant_in" &&
                              (e.amount === ev.amount ||
                                e.date.substring(0, 7) === ev.date.substring(0, 7)),
                          );
                          if (duplicateTenantIn) return false;
                        }
                        return true;
                      });

                      filteredEvents.sort((a, b) => b.date.localeCompare(a.date));

                      if (filteredEvents.length === 0) {
                        return (
                          <div className="flex flex-col items-center justify-center py-10 text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/50 mb-3">
                              <User className="size-5 text-muted-foreground/60" />
                            </div>
                            <p className="text-sm font-medium text-foreground">
                              Немає історії орендарів
                            </p>
                            <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">
                              Тут зʼявляться записи, коли ви додасте орендаря або оновите оренду.
                            </p>
                          </div>
                        );
                      }

                      return (
                        <div className="relative pl-6 space-y-6 mt-4 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                          <div className="absolute bottom-0 left-[11px] top-2 w-[1px] bg-border/40" />
                          {filteredEvents.map((ev, i) => {
                            const isLatest = i === 0;
                            const isActiveStart =
                              ev.type === "tenant_in" && ev.tenant?.status === "active";

                            let label = "";
                            let deltaText = null;

                            if (ev.type === "rent_update") {
                              if (ev.isFirstPeriod) {
                                label = t("dash.leaseStarted");
                                deltaText = (
                                  <span className="text-primary font-bold">
                                    <Money value={ev.amount || 0} />
                                  </span>
                                );
                              } else {
                                const diff = (ev.amount || 0) - (ev.prevAmount || 0);
                                if (diff > 0) label = t("dash.rentUpdatedInc");
                                else if (diff < 0) label = t("dash.rentUpdatedDec");
                                else label = t("dash.leaseRenewed");

                                if (diff !== 0) {
                                  deltaText = (
                                    <span className="flex items-center gap-1.5 font-bold text-foreground">
                                      <span className="text-muted-foreground line-through font-normal">
                                        <Money value={ev.prevAmount || 0} />
                                      </span>
                                      <span>→</span>
                                      <span className="text-primary font-bold">
                                        <Money value={ev.amount || 0} />
                                      </span>
                                    </span>
                                  );
                                } else {
                                  deltaText = (
                                    <span className="text-primary font-bold">
                                      <Money value={ev.amount || 0} />
                                    </span>
                                  );
                                }
                              }
                            } else if (ev.type === "tenant_in") {
                              label = "Орендар заїхав";
                              deltaText = (
                                <span className="text-primary font-bold">
                                  <Money value={ev.amount || 0} />
                                </span>
                              );
                            } else if (ev.type === "tenant_out") {
                              label = "Орендар виїхав";
                            }

                            return (
                              <div key={i} className="relative group">
                                {/* Timeline Dot */}
                                <div className="absolute -left-6 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-background ring-1 ring-border shadow-sm">
                                  <div
                                    className={cn(
                                      "size-1.5 rounded-full",
                                      isActiveStart
                                        ? "bg-success"
                                        : ev.type === "rent_update"
                                          ? "bg-primary"
                                          : "bg-muted-foreground/50",
                                    )}
                                  />
                                </div>

                                <div className="flex items-start justify-between gap-4">
                                  <div>
                                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                      {label}
                                      {deltaText}
                                    </h4>
                                    <div className="flex items-center gap-2 mt-1">
                                      <span className="text-xs text-muted-foreground font-medium">
                                        {formatMonth(ev.date)}
                                      </span>
                                      {isActiveStart && (
                                        <span className="rounded bg-success/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-success">
                                          Активна
                                        </span>
                                      )}
                                      {ev.type === "tenant_out" && (
                                        <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                                          Завершена
                                        </span>
                                      )}
                                    </div>
                                    {ev.tenant && (
                                      <p className="text-xs text-muted-foreground/80 mt-1.5 flex items-center gap-1.5">
                                        <User className="size-3 shrink-0" />
                                        {ev.tenant.name}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </SectionCard>
                </div>
              </div>
            </div>

            {/* 3. EXPENSE SECTION */}
            <div className="space-y-4 mt-8">
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Left: Expense Overview */}
                <div className="flex flex-col h-full">
                  <SectionCard
                    title={t("dash.expOverview")}
                    description={t("dash.expOverviewDesc")}
                    className="flex-1 rounded-3xl shadow-sm border border-border/50 flex flex-col justify-between"
                    action={
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl h-8 text-xs"
                        onClick={() => navigate({ to: "/expenses" })}
                      >
                        <Briefcase className="size-3.5 mr-1" /> {t("dash.viewAll")}
                      </Button>
                    }
                  >
                    <div className="mt-2 space-y-4">
                      <div className="max-h-[190px] space-y-2 overflow-hidden">
                        {expenseMetrics.recentExpenses.length > 0 ? (
                          expenseMetrics.recentExpenses.map((e) => (
                            <div
                              key={e.id}
                              className="flex items-center justify-between gap-3 text-sm"
                            >
                              <span className="min-w-0 truncate text-muted-foreground">
                                <span className="capitalize">{e.category.replace("_", " ")}</span>
                                {e.notes ? ` · ${e.notes}` : ""}
                                <span className="ml-1.5 text-xs opacity-70">
                                  {new Date(e.spent_on).toLocaleDateString()}
                                </span>
                              </span>
                              <span className="shrink-0 font-medium text-foreground">
                                <Money value={Number(e.amount)} />
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="text-sm text-muted-foreground py-4 text-center border border-dashed border-border/50 rounded-xl">
                            {t("dash.noExpenses")}
                          </div>
                        )}
                      </div>
                      <div className="border-t border-border/40 pt-3">
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                          {t("dash.totExpenses")}
                        </div>
                        <div className="text-2xl font-bold tracking-tight text-foreground mt-0.5 tabular-nums">
                          <Money value={expenseMetrics.totalLast12m} />
                        </div>
                      </div>
                    </div>
                  </SectionCard>
                </div>

                {/* Right: Income vs Expenses Trend */}
                <div className="flex flex-col h-full">
                  <SectionCard
                    title={t("dash.incVsExpTrend")}
                    description={t("dash.incVsExpDesc")}
                    className="flex-1 rounded-3xl shadow-sm border border-border/50"
                    action={
                      <ExpenseFormDialog
                        trigger={
                          <Button size="sm" variant="outline" className="rounded-xl h-8 text-xs">
                            <Plus className="size-3.5 mr-1" /> {t("dash.addExpense")}
                          </Button>
                        }
                      />
                    }
                  >
                    <div className="flex-1 min-h-[150px] max-h-[200px]">
                      <IncomeVsExpenseChart data={trend} />
                    </div>
                  </SectionCard>
                </div>
              </div>
            </div>

            {/* 5. PHOTOS GALLERY */}
            <SectionCard
              title={t("dash.propGallery")}
              description={t("dash.propGalleryDesc")}
              className="rounded-3xl border border-border/50 shadow-sm"
              action={<PhotoUploadButton propertyId={property.id} />}
            >
              <div className="mt-2">
                <PropertyPhotoGallery
                  propertyId={property.id}
                  photos={property.photos ?? []}
                  currentCover={property.photo_url}
                  propertyName={property.name ?? null}
                />
              </div>
            </SectionCard>

            {/* Edit Modal Component */}
            <PropertyFormDialog property={property} open={editOpen} onOpenChange={setEditOpen} />
            <QuickPhotoDialog property={property} open={photoOpen} onOpenChange={setPhotoOpen} />
          </>
        )}
      </main>
    </>
  );
}
