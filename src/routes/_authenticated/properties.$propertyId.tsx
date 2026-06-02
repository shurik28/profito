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

import { TopBar } from "@/components/app/TopBar";
import { SectionCard } from "@/components/app/SectionCard";
import { KpiCard } from "@/components/app/KpiCard";
import { Money } from "@/components/app/Money";
import { PropertyFormDialog } from "@/components/app/PropertyFormDialog";
import { PropertyPhotoGallery } from "@/components/app/PropertyPhotoGallery";
import { UpdateRentDialog, type RentPeriod } from "@/components/app/UpdateRentDialog";
import { HealthScoreBadge } from "@/components/app/HealthScoreBadge";
import { PropertyCompleteness } from "@/components/app/properties/PropertyCompleteness";
import { ExpenseFormDialog } from "@/components/app/ExpenseFormDialog";
import { IncomeVsExpenseChart } from "@/components/app/charts/IncomeVsExpenseChart";
import { MarketRentHelper } from "@/components/app/MarketRentHelper";
import { ActivityTimeline } from "@/components/app/timeline/ActivityTimeline";
import { UpdatePropertyValueDialog } from "@/components/app/UpdatePropertyValueDialog";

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

import {
  deleteProperty,
  getProperty,
  USAGE_STATUS_LABELS,
  type UsageStatus,
  addPhotosToProperty,
  updateProperty,
} from "@/services/properties";
import { listExpenses, getUpcomingExpenses, type Expense } from "@/services/expenses";
import { listIncome, createIncome } from "@/services/income";
import { listEvents } from "@/services/events";
import { getMortgageByProperty } from "@/services/mortgages";
import { getDashboard } from "@/services/dashboard";
import {
  roi as roiFn,
  capRate as capRateFn,
  paybackPeriod,
  irr as irrFn,
} from "@/analytics/finance";
import { computeHealth, dataCompletenessPct } from "@/analytics/health";
import { usePropertyPhoto } from "@/hooks/use-property-photo";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/properties/$propertyId")({
  head: () => ({ meta: [{ title: "Property — Profito" }] }),
  component: PropertyDetailPage,
});

function QuickPhotoDialog({
  property,
  open,
  onOpenChange,
}: {
  property: NonNullable<Awaited<ReturnType<typeof import("@/services/properties").getProperty>>>;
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
    if (rejected.length) toast.error("Photos must be images ≤ 1 MB");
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
      toast.success("Photos uploaded");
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
            Add Photos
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
              <p className="text-sm font-medium text-foreground">Click to select photos</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                JPEG, PNG, WebP · max 1 MB each
              </p>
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
                    className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition text-white text-xs font-semibold"
                  >
                    Remove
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
                {files.length === 1 ? "photo" : "photos"} ready to upload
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
            Cancel
          </Button>
          <Button
            onClick={() => uploadMutation.mutate()}
            disabled={!files.length || uploadMutation.isPending}
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Uploading…
              </>
            ) : (
              <>
                <ImagePlus className="size-3.5" />
                Save {files.length > 0 ? `${files.length} ` : ""}Photo
                {files.length !== 1 ? "s" : ""}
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

  const [editOpen, setEditOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [updateRentOpen, setUpdateRentOpen] = useState(false);
  const [updateValueOpen, setUpdateValueOpen] = useState(false);
  const [editingRentPeriod, setEditingRentPeriod] = useState<RentPeriod | null>(null);
  const [isRentHistoryExpanded, setIsRentHistoryExpanded] = useState(false);
  const [rentAmount, setRentAmount] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);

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
  const eventsQ = useQuery({
    queryKey: ["events", propertyId],
    queryFn: () => listEvents({ propertyId, important_only: true }),
  });

  // Mutations
  const recordIncome = useMutation({
    mutationFn: async () => {
      const n = Number(rentAmount);
      if (!Number.isFinite(n) || n <= 0) throw new Error("Enter a valid amount");
      return createIncome({
        property_id: propertyId,
        amount: n,
        source: "rent",
        received_on: new Date().toISOString().slice(0, 10),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["income"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Rent income recorded successfully");
      setRentAmount("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: () => deleteProperty(propertyId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      toast.success("Property deleted successfully");
      navigate({ to: "/properties" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const property = propertyQ.data;
  const { data: photoUrl } = usePropertyPhoto(property?.photo_url);

  const rentPeriods = useMemo(() => {
    let rp: Array<{ amount: number; startDate: string; endDate?: string | null }> = [];
    if (!property) return rp;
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
    const recentExp = (expensesQ.data ?? []).filter((e) => new Date(e.spent_on) >= ninety);

    const activeMonths = new Set<string>();
    const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    recentIncome.forEach((i) => activeMonths.add(monthKey(new Date(i.received_on))));
    recentExp.forEach((e) => activeMonths.add(monthKey(new Date(e.spent_on))));

    const divisor = Math.max(1, activeMonths.size);

    let monthlyIncome = 0;
    if (rentPeriods.length > 0) {
      const monthKeys = [0, 1, 2].map((offset) => {
        const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
        return monthKey(d);
      });
      let sum = 0;
      monthKeys.forEach((mKey) => {
        const activePeriod = rentPeriods.find((rp) => {
          const start = rp.startDate.slice(0, 7);
          const end = rp.endDate ? rp.endDate.slice(0, 7) : null;
          return mKey >= start && (!end || mKey <= end);
        });
        sum += activePeriod ? activePeriod.amount : 0;
      });
      monthlyIncome = sum / 3;
    } else {
      monthlyIncome = recentIncome.reduce((s, i) => s + Number(i.amount), 0) / divisor;
    }

    const monthlyExpenses = recentExp.reduce((s, e) => s + Number(e.amount), 0) / divisor;

    const cashFlow = monthlyIncome - monthlyExpenses;
    const hasRecentIncome = recentIncome.length > 0;

    return { monthlyIncome, monthlyExpenses, cashFlow, hasRecentIncome };
  }, [incomeQ.data, expensesQ.data, property, rentPeriods]);

  const invested = useMemo(() => {
    return Number(property?.purchase_price ?? 0) + Number(property?.renovation_cost ?? 0);
  }, [property]);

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
        })
      : null;
  }, [property, stats, expensesQ.data]);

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
      const d = new Date(e.spent_on);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const j = idx.get(k);
      if (j !== undefined) months[j].expenses += Number(e.amount);
    }
    return months.map((m) => ({ month: m.label, income: m.income, expenses: m.expenses }));
  }, [incomeQ.data, expensesQ.data, rentPeriods]);

  // Computes premium conversational insights comparing property to portfolio averages and historical months
  const intelligenceInsights = useMemo(() => {
    if (!property) return [];
    const list: string[] = [];

    // Insight 1: Cash flow performance
    if (stats.cashFlow > 0) {
      list.push(
        `This property generated a net positive +$${Math.round(stats.cashFlow).toLocaleString()} in profit this month.`,
      );
    } else if (stats.cashFlow < 0) {
      list.push(
        `This property registered a temporary deficit of -$${Math.abs(Math.round(stats.cashFlow)).toLocaleString()} due to recent maintenance outlays.`,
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
  }, [property, stats, expensesQ.data, dashboardQ.data, roi]);

  return (
    <>
      <TopBar
        title={property?.name ?? "Property Detail"}
        description="Premium Investment Overview"
        action={
          property && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 border-primary/20 bg-background/50 hover:bg-accent text-xs"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="mr-1.5 size-3.5" /> Edit Asset
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-2xl border-border/60 bg-card">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="font-semibold text-foreground">
                      Remove this property investment?
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-muted-foreground text-sm">
                      This will delete the property record from your portfolio. Associated
                      transaction history (income and expenses) will remain in your primary
                      accounting sheets.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="gap-2">
                    <AlertDialogCancel className="rounded-xl border-border/40 hover:bg-secondary">
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      className="rounded-xl bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                      onClick={() => remove.mutate()}
                    >
                      Delete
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
            <ArrowLeft className="mr-1.5 size-4" /> All properties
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
            <h3 className="text-lg font-semibold">Investment details missing</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              This property may have been recently removed or archived.
            </p>
            <Button asChild className="mt-4 rounded-xl" size="sm">
              <Link to="/properties">Return to properties</Link>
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
                    <span className="text-xs">No cover photo uploaded</span>
                  </div>
                )}

                {/* Upload/Change Photo Button */}
                <div className="absolute bottom-3 right-3 z-10">
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="size-9 rounded-full bg-background/85 shadow-sm backdrop-blur transition hover:scale-105 active:scale-95"
                    onClick={() => setPhotoOpen(true)}
                    title={photoUrl ? "Change cover photo" : "Add cover photo"}
                  >
                    <Camera className="size-4 text-foreground" />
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
                      : "Vacancy Status Unset"}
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
                      {property.property_type || "asset"}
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
                      Current Estimated Value
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <div className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl tabular-nums">
                        <Money value={currentValue} />
                      </div>
                      <div
                        className={cn(
                          "text-sm font-semibold tabular-nums",
                          appreciation > 0
                            ? "text-success"
                            : appreciation < 0
                              ? "text-destructive"
                              : "text-muted-foreground",
                        )}
                      >
                        {appreciation > 0 ? "+" : ""}
                        <Money value={currentValue - invested} /> ({appreciation > 0 ? "+" : ""}
                        {formatPercent(appreciation, 1)}) growth
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 font-light">
                      Based on the most recent value you provided.
                    </div>
                  </div>

                  <hr className="border-border/40" />

                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Purchase Price
                    </div>
                    <div className="mt-1 text-lg font-medium tracking-tight text-foreground tabular-nums">
                      <Money value={invested} />
                    </div>
                  </div>
                </div>

                {/* Micro Action Helper */}
                <p className="text-[11px] text-muted-foreground/80 flex items-center gap-1.5 font-light">
                  <Info className="size-3 text-primary/70 shrink-0" />
                  Status can be updated via the Edit Asset panel.
                </p>
              </div>
            </div>

            {/* 2. DYNAMIC QUICK INSIGHTS */}
            <div className="rounded-3xl border border-primary/10 bg-primary/5 dark:bg-primary/[0.02] p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="size-4 text-primary animate-pulse" />
                <h3 className="text-sm font-semibold tracking-wide text-foreground">
                  Property Intelligence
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
                Property Details
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Spec Card 1: Core Physical */}
                <div className="rounded-2xl border border-border/50 bg-card p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      Physical Characteristics
                    </span>
                    <Home className="size-4 text-muted-foreground/70" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">Type</span>
                      <span className="font-medium text-foreground capitalize">
                        {property.property_type || "apartment"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">Area Size</span>
                      <span className="font-medium text-foreground">
                        {property.area_sqm ? (
                          <span className="flex items-center gap-1">
                            <Maximize2 className="size-3 text-muted-foreground/60" />{" "}
                            {property.area_sqm} m²
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic font-normal text-[11px]">
                            Unset
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Rooms count</span>
                      <span className="font-medium text-foreground">{property.rooms || "—"}</span>
                    </div>
                  </div>
                </div>

                {/* Spec Card 2: Condition & Age */}
                <div className="rounded-2xl border border-border/50 bg-card p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      Renovation & Interior
                    </span>
                    <Layers className="size-4 text-muted-foreground/70" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">Condition</span>
                      <span className="font-medium text-foreground capitalize">
                        {property.renovation_level
                          ? property.renovation_level.replace("_", " ")
                          : "basic"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">Furnished</span>
                      <span className="font-medium text-foreground">
                        {property.furnished ? "Fully Furnished" : "Unfurnished"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Purchase date</span>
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
                      Purchase Profile
                    </span>
                    <DollarSign className="size-4 text-muted-foreground/70" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">Purchase price</span>
                      <span className="font-medium text-foreground">
                        <Money value={Number(property.purchase_price ?? 0)} />
                      </span>
                    </div>
                    <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                      <span className="text-muted-foreground">Renovation cost</span>
                      <span className="font-medium text-foreground">
                        <Money value={Number(property.renovation_cost ?? 0)} />
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Total Capital</span>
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
                      Financing & Loan
                    </span>
                    <CreditCard className="size-4 text-muted-foreground/70" />
                  </div>
                  {mortgageQ.data ? (
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                        <span className="text-muted-foreground">Loan Principal</span>
                        <span className="font-medium text-foreground">
                          <Money value={Number(mortgageQ.data.principal ?? 0)} />
                        </span>
                      </div>
                      <div className="flex justify-between text-xs border-b border-border/30 pb-1.5">
                        <span className="text-muted-foreground">Interest Rate</span>
                        <span className="font-medium text-foreground">
                          {mortgageQ.data.interest_rate}%
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Payment</span>
                        <span className="font-semibold text-primary">
                          <Money value={Number(mortgageQ.data.monthly_payment ?? 0)} />
                          /mo
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col justify-center flex-1 text-center py-2">
                      <p className="text-[11px] text-muted-foreground leading-normal font-light">
                        Add more details to improve your investment insights. Track mortgage details
                        in Edit to deduct loan payments.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 4. EMBEDDED PROPERTY ANALYTICS */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Property Analytics
                </h2>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs text-primary hover:text-primary/80"
                >
                  <Link to="/properties/$propertyId/analytics" params={{ propertyId }}>
                    View full analytics →
                  </Link>
                </Button>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                {/* Trend Chart Card */}
                <div className="rounded-3xl border border-border/50 bg-card p-5 lg:col-span-2 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-semibold tracking-tight text-foreground">
                        Income vs Expenses
                      </h3>
                      <p className="text-xs text-muted-foreground font-light mt-0.5">
                        Performance over the past 12 months
                      </p>
                    </div>
                  </div>
                  <IncomeVsExpenseChart data={trend} />
                </div>

                {/* Capital Growth */}
                <div className="rounded-3xl border border-border/50 bg-card p-5 flex flex-col shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-semibold tracking-tight text-foreground">
                        Capital Growth
                      </h3>
                      <p className="text-xs text-muted-foreground font-light mt-0.5">
                        Property value evolution and appreciation
                      </p>
                    </div>
                    <UpdatePropertyValueDialog
                      property={property}
                      open={updateValueOpen}
                      onOpenChange={setUpdateValueOpen}
                      trigger={
                        <Button size="sm" variant="outline" className="h-8 gap-1.5 rounded-xl text-xs whitespace-nowrap bg-background hover:bg-muted shrink-0">
                          <TrendingUp className="size-3.5" /> Update Value
                        </Button>
                      }
                    />
                  </div>

                  <div className="space-y-4 flex-1 flex flex-col justify-center">
                    <div className="grid grid-cols-2 gap-4 border-b border-border/30 pb-3">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                          Purchase Price
                        </div>
                        <div className="text-lg font-bold text-foreground mt-0.5 tabular-nums">
                          <Money value={invested} />
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                          Current Estimated Value
                        </div>
                        <div className="text-lg font-bold text-foreground mt-0.5 tabular-nums">
                          <Money value={currentValue} />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                        Growth
                      </div>
                      <div
                        className={cn(
                          "text-lg font-bold tabular-nums",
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
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground leading-snug flex items-start gap-1.5 border-t border-border/30 pt-4 font-light">
                    <Sparkles className="size-3.5 text-primary shrink-0 mt-0.5" />
                    Coming soon: market-based property valuation using comparable sales and regional market data.
                  </p>
                </div>
              </div>

              {/* Advanced Analytics Accordion */}
              <div className="rounded-3xl border border-border/50 bg-card overflow-hidden shadow-sm">
                <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className="w-full flex items-center justify-between p-5 hover:bg-muted/40 h-auto rounded-none text-foreground font-semibold text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <Percent className="size-4 text-primary" />
                        <span>Advanced Investment Analytics</span>
                      </div>
                      {advancedOpen ? (
                        <ChevronUp className="size-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="size-4 text-muted-foreground" />
                      )}
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="border-t border-border/30 bg-muted/20 p-5">
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                      <KpiCard
                        label="Return on Investment (ROI)"
                        value={formatPercent(roi, 1)}
                        className="bg-card shadow-sm border border-border/40"
                        hint="Averages net annual cash return on capital"
                      />
                      <KpiCard
                        label="Capitalization Rate"
                        value={formatPercent(capRate, 1)}
                        className="bg-card shadow-sm border border-border/40"
                        hint="Annual NOI divided by today's property estimate"
                      />
                      <KpiCard
                        label="Internal Rate of Return (IRR)"
                        value={irrValue == null ? "—" : formatPercent(irrValue, 1)}
                        className="bg-card shadow-sm border border-border/40"
                        hint="Estimated IRR computed on a standard 10-yr holding cycle"
                      />
                      <KpiCard
                        label="Estimated Payback Cycle"
                        value={payback ? `${payback.toFixed(1)} yrs` : "—"}
                        className="bg-card shadow-sm border border-border/40"
                        hint="Timeline required to recover total initial capital"
                      />
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </div>
            </div>

            {/* Quick Actions (Record Rent & Expenses) */}
            <div className="grid gap-6 md:grid-cols-2">
              <SectionCard
                title="Record rent income"
                description="Instantly log a rental income payment."
                className="rounded-3xl border border-border/50 shadow-sm"
              >
                <form
                  className="flex gap-2 mt-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    recordIncome.mutate();
                  }}
                >
                  <Input
                    inputMode="decimal"
                    placeholder="Rent payment amount"
                    value={rentAmount}
                    onChange={(e) => setRentAmount(e.target.value)}
                    className="rounded-xl border-border/60"
                  />
                  <Button
                    type="submit"
                    disabled={recordIncome.isPending}
                    className="rounded-xl px-5"
                  >
                    <Plus className="size-4 mr-1.5" /> Log Rent
                  </Button>
                </form>
                <div className="mt-4">
                  <MarketRentHelper
                    actualMonthlyRent={stats.monthlyIncome}
                    estimatedMonthlyRent={property.estimated_monthly_rent}
                  />
                </div>
              </SectionCard>

              <SectionCard
                title="Log Property Expense"
                description="Deduct operational, maintenance or tax costs."
                className="rounded-3xl border border-border/50 shadow-sm"
                action={
                  <ExpenseFormDialog
                    trigger={
                      <Button size="sm" variant="outline" className="rounded-xl h-8 text-xs">
                        <Plus className="size-3.5 mr-1" /> New Expense
                      </Button>
                    }
                  />
                }
              >
                <p className="text-xs text-muted-foreground leading-normal mt-2">
                  Total recorded outlays:{" "}
                  <span className="font-semibold text-foreground">
                    <Money
                      value={(expensesQ.data ?? []).reduce((s, e) => s + Number(e.amount), 0)}
                    />
                  </span>
                  {" · "}
                  <span className="font-medium text-foreground">
                    {expensesQ.data?.length ?? 0} transactions
                  </span>
                </p>
              </SectionCard>
            </div>

            {/* Property Value History List */}
            {property.property_value_history && property.property_value_history.length > 0 && (
              <div className="rounded-3xl border border-border/50 bg-card shadow-sm overflow-hidden mt-6">
                <div className="px-5 py-4 bg-muted/20 border-b border-border/50">
                  <h4 className="text-sm font-semibold text-foreground">Property Value History</h4>
                  <p className="text-xs text-muted-foreground mt-1">Foundation for future investment analytics.</p>
                </div>
                <div className="divide-y divide-border/50">
                  {[...property.property_value_history]
                    .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))
                    .map((record) => (
                      <div key={record.id} className="p-5 flex items-center justify-between hover:bg-muted/10 transition-colors">
                        <div>
                          <div className="font-semibold text-sm text-foreground">
                            <Money value={record.value} />
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {record.source || "Owner Estimate"}
                          </div>
                          {record.notes && (
                            <div className="text-[11px] text-muted-foreground/80 mt-1.5 max-w-lg">
                              {record.notes}
                            </div>
                          )}
                        </div>
                        <div className="text-xs font-medium text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-lg shrink-0">
                          {new Date(record.effectiveDate).toLocaleDateString(undefined, { month: "short", year: "numeric", day: "numeric" })}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Rental History */}
            <SectionCard
              title="Rental History"
              description="Chronological log of monthly rent revisions and active periods."
              className="rounded-3xl border border-border/50 shadow-sm"
              action={
                <UpdateRentDialog
                  property={property}
                  open={updateRentOpen}
                  onOpenChange={setUpdateRentOpen}
                  trigger={
                    <Button size="sm" variant="outline" className="rounded-xl h-8 text-xs">
                      <Plus className="size-3.5 mr-1" /> Update Rent
                    </Button>
                  }
                />
              }
            >
              {(() => {
                let periods = property.rental_periods || [];
                
                // 1. Sort & Filter duplicate/overlapping same-amount periods
                if (periods.length > 0) {
                  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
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

                const formatMonth = (dateStr: string) => {
                  if (!dateStr) return "";
                  const d = new Date(dateStr);
                  if (isNaN(d.getTime())) return dateStr;
                  return d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
                };

                // 2. Pre-calculate label and deltaText chronologically (oldest to newest) to avoid slice bugs,
                // but order them newest-first for presentation.
                const reversedPeriods = periods.slice().reverse();
                const items = reversedPeriods.map((period, idx) => {
                  const prevPeriod = reversedPeriods[idx + 1];
                  const isFirst = !prevPeriod;

                  let label = "Rent started";
                  let deltaText = null;

                  if (!isFirst) {
                    const diff = period.amount - prevPeriod.amount;
                    if (diff > 0) {
                      label = "Rent increased";
                    } else if (diff < 0) {
                      label = "Rent decreased";
                    } else {
                      label = "Rent updated";
                    }
                    if (diff !== 0) {
                      deltaText = (
                        <span className="flex items-center gap-1.5 font-bold text-foreground">
                          <span className="text-muted-foreground line-through font-normal">
                            <Money value={prevPeriod.amount} />
                          </span>
                          <span>→</span>
                          <span className="text-primary font-bold">
                            <Money value={period.amount} />
                          </span>
                        </span>
                      );
                    } else {
                      deltaText = (
                        <span className="text-primary font-bold">
                          <Money value={period.amount} />
                        </span>
                      );
                    }
                  } else {
                    deltaText = (
                      <span className="text-primary font-bold">
                        <Money value={period.amount} />
                      </span>
                    );
                  }

                  return {
                    period,
                    label,
                    deltaText,
                  };
                });

                const initialCutoff = 4;
                const shouldTruncate = items.length > initialCutoff + 1;
                const displayItems = (!isRentHistoryExpanded && shouldTruncate)
                  ? items.slice(0, initialCutoff)
                  : items;

                return (
                  <div className="relative">
                    <div className="relative border-l border-border/60 pl-6 ml-3 space-y-6 mt-4 py-2">
                      {displayItems.map(({ period, label, deltaText }, idx) => {
                        return (
                          <div key={period.id || idx} className="relative group/period">
                            {/* Dot indicator */}
                            <div
                              className={cn(
                                "absolute -left-[31px] top-1 flex size-4 items-center justify-center rounded-full border bg-background shadow-sm",
                                period.endDate === null ? "border-primary" : "border-border",
                              )}
                            >
                              <div
                                className={cn(
                                  "size-1.5 rounded-full",
                                  period.endDate === null ? "bg-primary" : "bg-muted-foreground/30",
                                )}
                              />
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 text-xs pr-8">
                              <div>
                                <div className="font-semibold text-foreground flex flex-wrap items-center gap-1.5">
                                  <span>{label}</span>
                                  {deltaText}
                                </div>
                                <div className="text-[10px] text-muted-foreground mt-0.5 font-light">
                                  {formatMonth(period.startDate)} —{" "}
                                  {period.endDate
                                    ? formatMonth(period.endDate)
                                    : (() => {
                                        if (
                                          !property?.usage_status ||
                                          property.usage_status === "rented"
                                        ) {
                                          return (
                                            <span className="text-success font-medium uppercase tracking-wider text-[9px] bg-success/10 px-1.5 py-0.5 rounded-full">
                                              Active
                                            </span>
                                          );
                                        }
                                        if (
                                          property.usage_status === "renovating" ||
                                          property.usage_status === "not_ready"
                                        ) {
                                          return (
                                            <span className="text-amber-500 font-medium uppercase tracking-wider text-[9px] bg-amber-500/10 px-1.5 py-0.5 rounded-full">
                                              Expected
                                            </span>
                                          );
                                        }
                                        if (property.usage_status === "vacant") {
                                          return (
                                            <span className="text-blue-500 font-medium uppercase tracking-wider text-[9px] bg-blue-500/10 px-1.5 py-0.5 rounded-full">
                                              Vacant
                                            </span>
                                          );
                                        }
                                        return (
                                          <span className="text-muted-foreground font-medium uppercase tracking-wider text-[9px] bg-muted/10 px-1.5 py-0.5 rounded-full">
                                            Personal
                                          </span>
                                        );
                                      })()}
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-xs opacity-0 group-hover/period:opacity-100 transition-opacity absolute right-0 top-0"
                                onClick={() => setEditingRentPeriod(period)}
                              >
                                <Pencil className="size-3" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {!isRentHistoryExpanded && shouldTruncate && (
                      <div className="absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-card via-card/85 to-transparent flex items-end justify-center pb-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => setIsRentHistoryExpanded(true)} 
                          className="rounded-full bg-card shadow-sm border-border text-xs h-8"
                        >
                          <ChevronDown className="w-3.5 h-3.5 mr-1.5" /> 
                          Show full history
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })()}
              
              {editingRentPeriod && (
                <UpdateRentDialog
                  property={property}
                  open={!!editingRentPeriod}
                  onOpenChange={(open) => !open && setEditingRentPeriod(null)}
                  editingPeriod={editingRentPeriod}
                />
              )}
            </SectionCard>

            {/* 5. PHOTOS GALLERY */}
            <SectionCard
              title="Property Gallery"
              description="Upload or manage property and room photography"
              className="rounded-3xl border border-border/50 shadow-sm"
            >
              <div className="mt-2">
                <PropertyPhotoGallery
                  propertyId={property.id}
                  photos={property.photos ?? []}
                  currentCover={property.photo_url}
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
