import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Building2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Sparkles,
  Heart,
  PiggyBank,
  ArrowRight,
  Settings2,
  ImagePlus,
  Loader2,
  Pencil,
  Eye,
} from "lucide-react";

import { TopBar } from "@/components/app/TopBar";
import { KpiCard } from "@/components/app/KpiCard";
import { SectionCard } from "@/components/app/SectionCard";
import { Money } from "@/components/app/Money";
import { EmptyState } from "@/components/app/EmptyState";
import { PropertyCard } from "@/components/app/PropertyCard";
import { ProfitTrendChart } from "@/components/app/charts/ProfitTrendChart";
import { IncomeVsExpenseChart } from "@/components/app/charts/IncomeVsExpenseChart";
import { OnboardingHero } from "@/components/app/OnboardingHero";
import { VerifyEmailBanner } from "@/components/app/VerifyEmailBanner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { getDashboard, type DashboardData } from "@/services/dashboard";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/hooks/use-profile";
import { usePropertyPhoto } from "@/hooks/use-property-photo";
import { ExpenseFormDialog } from "@/components/app/ExpenseFormDialog";
import { PropertyFormDialog } from "@/components/app/PropertyFormDialog";
import {
  USAGE_STATUS_LABELS,
  type UsageStatus,
  updateProperty,
  type Property,
} from "@/services/properties";
import { createIncome, type Income } from "@/services/income";
import { type Expense } from "@/services/expenses";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Profito" }] }),
  component: DashboardPage,
});

type Health = {
  score: number; // 0-100
  tone: "great" | "good" | "watch" | "low";
  headline: string;
  body: string;
};

function getHealth(d: DashboardData | undefined): Health {
  if (!d || d.properties.length === 0) {
    return {
      score: 0,
      tone: "low",
      headline: "Let's get started",
      body: "Add your first property and we'll guide you from there.",
    };
  }
  const cf = d.netCashFlow;
  const inc = d.monthlyIncome || 1;
  const ratio = cf / inc; // profit margin
  if (cf > 0 && ratio >= 0.4)
    return {
      score: Math.min(100, 70 + Math.round(ratio * 50)),
      tone: "great",
      headline: "Your portfolio is doing great",
      body: "You're earning more than you spend, with healthy margins.",
    };
  if (cf > 0)
    return {
      score: 55 + Math.round(ratio * 40),
      tone: "good",
      headline: "Your portfolio is healthy",
      body: "Income covers expenses comfortably this month.",
    };
  if (cf === 0)
    return {
      score: 45,
      tone: "watch",
      headline: "You're breaking even",
      body: "Income matches expenses — small changes could lift you into profit.",
    };
  return {
    score: Math.max(10, 40 + Math.round(ratio * 30)),
    tone: "low",
    headline: "Watch your spending",
    body: "Expenses are outpacing income right now. Let's see where it's going.",
  };
}

function HealthCard({ health, loading }: { health: Health; loading: boolean }) {
  const toneStyles: Record<Health["tone"], string> = {
    great: "from-emerald-500/20 via-emerald-500/5 to-transparent",
    good: "from-sky-500/20 via-sky-500/5 to-transparent",
    watch: "from-amber-500/20 via-amber-500/5 to-transparent",
    low: "from-rose-500/20 via-rose-500/5 to-transparent",
  };
  const ringColor: Record<Health["tone"], string> = {
    great: "text-emerald-500",
    good: "text-sky-500",
    watch: "text-amber-500",
    low: "text-rose-500",
  };

  if (loading) return <Skeleton className="h-44 w-full rounded-2xl" />;

  const circumference = 2 * Math.PI * 28;
  const dash = (health.score / 100) * circumference;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 sm:p-6",
        toneStyles[health.tone],
      )}
    >
      <div className="flex items-start gap-4">
        <div className="relative shrink-0">
          <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
            <circle
              cx="32"
              cy="32"
              r="28"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-muted/40"
            />
            <circle
              cx="32"
              cy="32"
              r="28"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference}`}
              className={cn("transition-all", ringColor[health.tone])}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums">
            {health.score}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Heart className="size-3.5" /> Portfolio health
          </div>
          <h2 className="mt-1 text-xl font-semibold leading-tight sm:text-2xl">
            {health.headline}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{health.body}</p>
        </div>
      </div>
    </div>
  );
}

function StoryCard({
  icon,
  title,
  value,
  story,
  trend,
}: {
  icon: React.ReactNode;
  title: string;
  value: React.ReactNode;
  story: string;
  trend?: "up" | "down" | "flat";
}) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {icon}
        {title}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <div className="text-2xl font-semibold">{value}</div>
        {trend === "up" && <TrendingUp className="size-4 text-emerald-500" />}
        {trend === "down" && <TrendingDown className="size-4 text-rose-500" />}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{story}</p>
    </div>
  );
}

function QuickPhotoDialog({
  property,
  open,
  onOpenChange,
}: {
  property: Property;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const qc = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  // Generate object-URL previews whenever files change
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
      const { addPhotosToProperty } = await import("@/services/properties");
      return addPhotosToProperty(property.id, files);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", property.id] });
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
          {/* Drop zone */}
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
              <p className="text-xs text-muted-foreground mt-0.5">JPEG, PNG, WebP · max 1 MB each</p>
            </div>
          </label>

          {/* Previews grid */}
          {previews.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {previews.map((url, idx) => (
                <div key={url} className="relative group aspect-square overflow-hidden rounded-xl border bg-muted">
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

          {/* File count badge */}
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
          <Button variant="ghost" onClick={() => handleClose(false)} disabled={uploadMutation.isPending}>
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
                Save {files.length > 0 ? `${files.length} ` : ""}Photo{files.length !== 1 ? "s" : ""}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function UpdateRentDialog({ property, trigger }: { property: Property; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(property?.estimated_monthly_rent?.toString() ?? "");
  const [effectiveFrom, setEffectiveFrom] = useState(() => {
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });
  const qc = useQueryClient();

  const updateRentMutation = useMutation({
    mutationFn: async () => {
      const newRent = Number(amount);
      if (!amount || !Number.isFinite(newRent) || newRent <= 0) {
        throw new Error("Enter a valid rent amount");
      }
      if (!effectiveFrom) {
        throw new Error("Select an effective date");
      }

      // Load metadata
      let meta: Record<string, unknown> = {};
      try {
        const parsed =
          typeof property.metadata === "string"
            ? JSON.parse(property.metadata || "{}")
            : property.metadata;
        if (parsed && typeof parsed === "object") {
          meta = parsed as Record<string, unknown>;
        }
      } catch {
        meta = {};
      }

      let rentPeriods: Array<{ amount: number; startDate: string; endDate?: string | null }> = [];
      if (Array.isArray(meta.rentPeriods)) {
        rentPeriods = [
          ...(meta.rentPeriods as Array<{
            amount: number;
            startDate: string;
            endDate?: string | null;
          }>),
        ];
      }

      const newStart = new Date(effectiveFrom);

      if (rentPeriods.length === 0) {
        // Create initial rent period if none exists
        // Start date is property purchase date or 6 months ago
        const initialStart =
          property.purchase_date ||
          new Date(newStart.getFullYear(), newStart.getMonth() - 6, 1).toISOString().slice(0, 10);

        // Calculate previous end date (day before new effective date)
        const prevEnd = new Date(newStart);
        prevEnd.setDate(prevEnd.getDate() - 1);
        const prevEndStr = prevEnd.toISOString().slice(0, 10);

        rentPeriods.push({
          amount: Number(property.estimated_monthly_rent || 0),
          startDate: initialStart,
          endDate: prevEndStr,
        });
      } else {
        // Set the end date of the last rent period to the day before the new effective date
        const lastPeriod = { ...rentPeriods[rentPeriods.length - 1] };

        const prevEnd = new Date(newStart);
        prevEnd.setDate(prevEnd.getDate() - 1);
        lastPeriod.endDate = prevEnd.toISOString().slice(0, 10);

        rentPeriods[rentPeriods.length - 1] = lastPeriod;
      }

      // Add the new rent period
      rentPeriods.push({
        amount: newRent,
        startDate: effectiveFrom,
        endDate: null,
      });

      // Save to metadata
      meta.rentPeriods = rentPeriods;

      // Update property in database
      await updateProperty(property.id, {
        estimated_monthly_rent: newRent,
        metadata: meta as import("@/integrations/supabase/types").Json,
      });

      // Also create an income entry in standard DB table for the new rent period start
      await createIncome({
        property_id: property.id,
        amount: newRent,
        source: "rent",
        received_on: effectiveFrom,
      }).catch(() => null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["income"] });
      toast.success("Rental income history updated successfully");
      setOpen(false);
    },
    onError: (e: Error) => {
      toast.error(e.message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="rounded-3xl max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Update Monthly Rent</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="rent-amount" className="text-xs">
              What is the new monthly rent?
            </Label>
            <div className="relative">
              <Input
                id="rent-amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="h-11 pl-4 rounded-xl"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="effective-date" className="text-xs">
              Effective from
            </Label>
            <Input
              id="effective-date"
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
          <Button
            className="w-full rounded-xl h-11"
            disabled={updateRentMutation.isPending}
            onClick={() => updateRentMutation.mutate()}
          >
            {updateRentMutation.isPending ? "Saving..." : "Save Rent Period"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SinglePropertyRecentActivity({
  recentExpenses = [],
  recentIncome = [],
  symbol,
  property,
}: {
  recentExpenses: Expense[];
  recentIncome: Income[];
  symbol: string;
  property: Property;
}) {
  const hasExpenses = recentExpenses.length > 0;
  const hasIncome = recentIncome.length > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Latest Income */}
      <div className="rounded-3xl border bg-card p-5 space-y-4 shadow-sm">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>Recent Rental Income</span>
            <UpdateRentDialog
              property={property}
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 rounded-full hover:bg-emerald-500/10 hover:text-emerald-500 text-muted-foreground"
                  title="Update Rent Period"
                >
                  <Pencil className="size-3.5" />
                </Button>
              }
            />
          </div>
          <span className="text-[10px] bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded-full font-medium uppercase tracking-wide">
            Live
          </span>
        </h4>
        {!hasIncome ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No recent rental income recorded yet.
          </p>
        ) : (
          <div className="divide-y border-t border-b">
            {recentIncome.map((inc) => (
              <div key={inc.id} className="py-3 flex justify-between items-center text-sm">
                <div>
                  <div className="font-semibold text-foreground">
                    {inc.source === "rent" ? "Monthly Rent" : "Other Income"}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(inc.received_on).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>
                </div>
                <div className="font-semibold text-emerald-500 tabular-nums">
                  +{symbol}
                  {Number(inc.amount).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Latest Expenses */}
      <div className="rounded-3xl border bg-card p-5 space-y-4 shadow-sm">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>Recent Expenses</span>
            <ExpenseFormDialog
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 rounded-full hover:bg-rose-500/10 hover:text-rose-500 text-muted-foreground"
                  title="Add Expense"
                >
                  <Plus className="size-3.5" />
                </Button>
              }
            />
          </div>
          <span className="text-[10px] bg-rose-500/10 text-rose-500 px-2 py-0.5 rounded-full font-medium uppercase tracking-wide">
            Live
          </span>
        </h4>
        {!hasExpenses ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No expenses recorded yet.
          </p>
        ) : (
          <div className="divide-y border-t border-b">
            {recentExpenses.map((exp) => (
              <div key={exp.id} className="py-3 flex justify-between items-center text-sm">
                <div>
                  <div className="font-semibold text-foreground truncate max-w-48 capitalize">
                    {exp.category}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(exp.spent_on).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>
                </div>
                <div className="font-semibold text-rose-500 tabular-nums">
                  -{symbol}
                  {Number(exp.amount).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SinglePropertyDashboard({ data }: { data: DashboardData }) {
  const [editOpen, setEditOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const singleStat = data.byProperty[0];
  const p = singleStat?.property;
  const currency = useCurrency();
  const symbol = { USD: "$", EUR: "€", ISK: "kr" }[currency] ?? "$";
  const { data: photoUrl } = usePropertyPhoto(p?.photo_url);

  if (!p) return null;

  const cf = singleStat.monthlyIncome - singleStat.monthlyExpenses;
  const inc = singleStat.monthlyIncome;
  const exp = singleStat.monthlyExpenses;
  const pct = inc > 0 ? Math.round((cf / inc) * 100) : 0;

  const occupiedLabel = p.usage_status
    ? USAGE_STATUS_LABELS[p.usage_status as UsageStatus]
    : singleStat.occupied
      ? "Rented"
      : "Vacant";

  const healthHeadline =
    cf > 0
      ? "Your property is performing well"
      : cf === 0
        ? "Your property is breaking even"
        : "Watch your property expenses";

  const healthBody =
    cf > 0
      ? "Healthy cash flow and stable expenses."
      : cf === 0
        ? "Income matches expenses exactly. Small changes could lift you into profit."
        : "Expenses are outpacing income. Let's see where the money is going.";

  const healthExplanation =
    cf > 0
      ? "Strong rental income and low expenses contribute to this score."
      : "Based on cash flow, occupancy and expense levels.";

  const healthScore =
    cf > 0
      ? Math.min(100, 65 + Math.round((cf / (inc || 1)) * 35))
      : cf === 0
        ? 50
        : Math.max(10, 50 + Math.round((cf / (exp || 1)) * 30));

  const tone: "great" | "good" | "watch" | "low" =
    cf > 0 ? (pct >= 40 ? "great" : "good") : cf === 0 ? "watch" : "low";

  const toneStyles = {
    great: "from-emerald-500/20 via-emerald-500/5 to-transparent border-emerald-500/20",
    good: "from-sky-500/20 via-sky-500/5 to-transparent border-sky-500/20",
    watch: "from-amber-500/20 via-amber-500/5 to-transparent border-amber-500/20",
    low: "from-rose-500/20 via-rose-500/5 to-transparent border-rose-500/20",
  };
  const ringColor = {
    great: "text-emerald-500",
    good: "text-sky-500",
    watch: "text-amber-500",
    low: "text-rose-500",
  };

  const circumference = 2 * Math.PI * 28;
  const dash = (healthScore / 100) * circumference;

  const tips: string[] = [];
  if (cf > 0) {
    tips.push("Your property generates strong cash flow.");
  } else if (cf < 0) {
    tips.push("Your costs are higher than income. Watch your active property expenses.");
  }
  if (!p.estimated_value && !p.current_value) {
    tips.push("Consider updating the estimated property value.");
  }
  if (!p.area_sqm || !p.rooms) {
    tips.push("Adding more property details improves analytics accuracy.");
  }
  if (!p.photo_url) {
    tips.push("Upload property photos to improve organization.");
  }
  if (tips.length < 3) {
    tips.push("Recording expenses regularly helps Profito project accurate returns.");
  }

  return (
    <div className="space-y-6">
      {/* Subtle Premium Banner */}
      <div className="rounded-2xl border bg-muted/40 p-4 border-border/60">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-primary animate-pulse" />
              Unlock Advanced Investment Insights
            </h4>
            <p className="text-[11px] text-muted-foreground leading-normal max-w-2xl">
              Get portfolio analytics, property comparisons, market benchmarks and advanced
              performance tracking.
            </p>
          </div>
          <Button
            asChild
            size="sm"
            variant="secondary"
            className="shrink-0 rounded-xl h-8 text-xs px-3"
          >
            <Link to="/analytics">Explore Premium</Link>
          </Button>
        </div>
      </div>

      {/* 1. Hero Card */}
      <div className="group relative overflow-hidden rounded-3xl border bg-card p-6 shadow-sm flex flex-col md:flex-row gap-6 items-center hover:shadow-md transition duration-200 cursor-pointer">
        {/* Full-card link for navigation */}
        <Link
          to="/properties/$propertyId"
          params={{ propertyId: p.id }}
          className="absolute inset-0 z-10"
        />

        {/* Actions inside the card (top-right) */}
        <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            className="h-8 rounded-xl text-xs gap-1.5 bg-background/85 backdrop-blur border border-border/50 shadow-sm hover:bg-background"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setEditOpen(true);
            }}
          >
            <Settings2 className="size-3.5 text-muted-foreground" />
            <span>Edit Details</span>
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="h-8 rounded-xl text-xs gap-1.5 bg-background/85 backdrop-blur border border-border/50 shadow-sm hover:bg-background"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setPhotoOpen(true);
            }}
          >
            <ImagePlus className="size-3.5 text-muted-foreground" />
            <span>Add Photo</span>
          </Button>
        </div>

        {/* Photo with occupancy status overlay + View Details centered */}
        <div className="relative aspect-[16/10] w-full md:w-64 shrink-0 overflow-hidden rounded-2xl bg-muted border z-0">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={p.name}
              className="size-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground/60 bg-muted/30">
              <Building2 className="size-10" />
            </div>
          )}
          {/* View Details centered on hover */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            <div className="bg-background/90 text-foreground text-xs font-semibold px-3 py-1.5 rounded-full shadow-md flex items-center gap-1.5 border border-border/50 translate-y-1 group-hover:translate-y-0 transition-transform duration-200">
              <Eye className="size-3.5 text-muted-foreground" />
              <span>View Details</span>
            </div>
          </div>
          <span
            className={cn(
              "absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-[10px] font-semibold backdrop-blur shadow-sm",
              p.usage_status === "rented" || occupiedLabel === "Rented"
                ? "text-success"
                : "text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                p.usage_status === "rented" || occupiedLabel === "Rented"
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-amber-500",
              )}
            />
            {occupiedLabel}
          </span>
        </div>

        {/* Details & Info */}
        <div className="flex-1 min-w-0 space-y-3.5 w-full z-0">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-primary">
              My Investment Overview
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1 truncate">
              {p.name}
            </h2>
            {(p.city || p.country || p.address) && (
              <p className="text-sm text-muted-foreground mt-1 truncate">
                {[p.city, p.country].filter(Boolean).join(", ") || p.address}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground pt-3 border-t">
            {p.area_sqm && (
              <div>
                Size: <span className="font-semibold text-foreground">{p.area_sqm} m²</span>
              </div>
            )}
            {p.rooms && (
              <div>
                Rooms: <span className="font-semibold text-foreground">{p.rooms}</span>
              </div>
            )}
            {p.furnished && (
              <div>
                Furnished: <span className="font-semibold text-foreground">Yes</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Key Metrics Row */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Monthly Income" value={<Money value={inc} />} hint="From active lease" />
        <KpiCard
          label="Monthly Expenses"
          value={<Money value={exp} />}
          hint="Operational & mortgage"
        />
        <KpiCard
          label="Monthly Profit"
          value={<Money value={cf} signed />}
          hint="Net monthly cash flow"
        />
        <KpiCard
          label="Estimated Value"
          value={
            <Money value={Number(p.estimated_value ?? p.current_value ?? p.purchase_price ?? 0)} />
          }
          hint="Based on your latest property valuation"
        />
      </div>

      {/* 3. Combined Health & Money Summary and Investment Tips */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Property Health & Money Summary (Option A) */}
        <div
          className={cn(
            "relative overflow-hidden rounded-3xl border bg-gradient-to-br p-6 shadow-sm space-y-6 md:col-span-2",
            toneStyles[tone],
          )}
        >
          <div className="flex items-start gap-4">
            <div className="relative shrink-0">
              <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  className="text-muted/40"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${dash} ${circumference}`}
                  className={cn("transition-all", ringColor[tone])}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums">
                {healthScore}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Heart className="size-3.5" /> Property Performance
              </div>
              <h3 className="mt-1 text-lg font-bold leading-tight tracking-tight text-foreground">
                {healthHeadline}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{healthBody}</p>
              <p className="mt-2 text-[10px] text-muted-foreground/80 font-medium tracking-wide">
                ℹ️ {healthExplanation}
              </p>
            </div>
          </div>

          <div className="border-t pt-5 space-y-3.5 border-border/40">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Monthly Financial Summary
            </h4>
            <div className="space-y-2.5">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Monthly Income</span>
                <span className="font-semibold text-foreground">
                  <Money value={inc} />
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Monthly Expenses</span>
                <span className="font-semibold text-foreground">
                  <Money value={exp} />
                </span>
              </div>
              <div className="flex justify-between items-center text-sm border-t pt-2.5 font-bold border-border/40">
                <span className="text-foreground font-semibold">Net Monthly Profit</span>
                <span className="text-foreground">
                  <Money value={cf} signed />
                </span>
              </div>
            </div>
            {cf > 0 && (
              <p className="text-xs text-muted-foreground bg-muted/40 rounded-xl p-3 border border-border/20">
                💡 You keep about <span className="font-bold text-foreground">{pct}%</span> of your
                monthly income.
              </p>
            )}
          </div>
        </div>

        {/* Investment Tips column */}
        <div className="flex flex-col justify-between rounded-3xl border bg-card p-6 space-y-4 shadow-sm">
          <div className="space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-primary" />
              <span>Investment Tips</span>
            </h4>
            <ul className="space-y-3">
              {tips.map((tip, idx) => (
                <li
                  key={idx}
                  className="flex gap-2.5 items-start text-xs text-muted-foreground leading-relaxed"
                >
                  <span className="text-primary mt-0.5 font-bold">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Calm, informative disclaimer */}
          <div className="rounded-2xl border bg-muted/30 p-4 border-border/50 text-[10px] text-muted-foreground/80 leading-relaxed">
            💡 Tips are generated based on your property profile and recent financial entries to
            help optimize your overview.
          </div>
        </div>
      </div>

      {/* 4. Recent Activity Lists */}
      <SinglePropertyRecentActivity
        recentExpenses={data.recentExpenses ?? []}
        recentIncome={data.recentIncome ?? []}
        symbol={symbol}
        property={p}
      />

      <PropertyFormDialog property={p} open={editOpen} onOpenChange={setEditOpen} />
      <QuickPhotoDialog property={p} open={photoOpen} onOpenChange={setPhotoOpen} />
    </div>
  );
}

function DashboardPage() {
  const [advanced, setAdvanced] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  const propertiesCount = data?.properties.length ?? 0;
  const health = getHealth(data);
  const topProperties = (data?.byProperty ?? []).slice(0, 3);

  const cf = data?.netCashFlow ?? 0;
  const inc = data?.monthlyIncome ?? 0;
  const exp = data?.monthlyExpenses ?? 0;
  const yearlyProfit = cf * 12;

  return (
    <>
      <TopBar
        title={propertiesCount === 1 ? "My Investment Overview" : "Your Portfolio"}
        description={
          propertiesCount === 1
            ? "A simple look at how your single property is performing."
            : "A simple look at how your investments are doing."
        }
        action={
          <Button asChild size="sm">
            <Link to="/properties">
              <Plus className="size-4" /> Add property
            </Link>
          </Button>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <VerifyEmailBanner />

        {isLoading ? (
          <div className="space-y-6">
            <Skeleton className="h-44 w-full rounded-2xl" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
            </div>
          </div>
        ) : propertiesCount === 0 ? (
          <OnboardingHero />
        ) : propertiesCount === 1 ? (
          <SinglePropertyDashboard data={data!} />
        ) : (
          <>
            {/* Hero: health summary */}
            <HealthCard health={health} loading={isLoading} />

            {/* Plain-language story cards */}
            <section className="grid gap-3 sm:gap-4 md:grid-cols-3">
              <StoryCard
                icon={<PiggyBank className="size-3.5" />}
                title="Monthly profit"
                value={<Money value={cf} signed />}
                trend={cf > 0 ? "up" : cf < 0 ? "down" : "flat"}
                story={
                  cf > 0
                    ? `You keep about ${formatPercent(inc ? (cf / inc) * 100 : 0, 0)} of what comes in.`
                    : cf < 0
                      ? "Your costs are higher than your income this month."
                      : "Income and expenses are roughly equal."
                }
              />
              <StoryCard
                icon={<TrendingUp className="size-3.5" />}
                title="Yearly outlook"
                value={<Money value={yearlyProfit} signed />}
                story={
                  yearlyProfit > 0
                    ? "If this month repeats, that's your year-end profit."
                    : "Projection based on this month's pace."
                }
              />
              <StoryCard
                icon={<Wallet className="size-3.5" />}
                title="What you own"
                value={<Money value={data?.totalValue ?? 0} />}
                story={`${propertiesCount} ${
                  propertiesCount === 1 ? "property" : "properties"
                } in your portfolio.`}
              />
            </section>

            {/* Where money goes — simple split */}
            {(inc > 0 || exp > 0) && (
              <SectionCard title="Where your money goes" description="A quick look at this month.">
                <div className="space-y-4">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Money coming in</span>
                      <Money value={inc} className="font-medium" />
                    </div>
                    <div className="h-2 rounded-full bg-muted">
                      <div
                        className="h-2 rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${Math.min(100, (inc / Math.max(inc, exp, 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Money going out</span>
                      <Money value={exp} className="font-medium" />
                    </div>
                    <div className="h-2 rounded-full bg-muted">
                      <div
                        className="h-2 rounded-full bg-rose-500 transition-all"
                        style={{ width: `${Math.min(100, (exp / Math.max(inc, exp, 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t pt-3 text-sm">
                    <span className="font-medium">You keep</span>
                    <Money value={cf} signed className="font-semibold" />
                  </div>
                </div>
              </SectionCard>
            )}

            {/* Properties */}
            <SectionCard
              title="Your properties"
              description={propertiesCount ? "Top ones from your portfolio." : undefined}
              action={
                propertiesCount ? (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/properties">
                      See all <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                ) : null
              }
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {topProperties.map((stat) => (
                  <PropertyCard key={stat.property.id} stat={stat} />
                ))}
              </div>
            </SectionCard>

            {/* Advanced toggle */}
            <div className="flex items-center justify-between rounded-2xl border bg-muted/30 p-4">
              <div className="flex items-start gap-3">
                <Settings2 className="mt-0.5 size-4 text-muted-foreground" />
                <div>
                  <Label htmlFor="advanced-mode" className="text-sm font-medium">
                    Advanced analytics
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Show charts, ROI, cap rate and detailed numbers.
                  </p>
                </div>
              </div>
              <Switch id="advanced-mode" checked={advanced} onCheckedChange={setAdvanced} />
            </div>

            {/* Advanced section (hidden by default) */}
            {advanced && (
              <>
                <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
                  <KpiCard
                    label="Portfolio Value"
                    loading={isLoading}
                    value={<Money value={data?.totalValue ?? 0} />}
                    hint={`${propertiesCount} properties`}
                    className="col-span-2"
                  />
                  <KpiCard
                    label="Monthly Income"
                    loading={isLoading}
                    value={<Money value={data?.monthlyIncome ?? 0} />}
                  />
                  <KpiCard
                    label="Monthly Expenses"
                    loading={isLoading}
                    value={<Money value={data?.monthlyExpenses ?? 0} />}
                  />
                  <KpiCard
                    label="Net Cash Flow"
                    loading={isLoading}
                    value={<Money value={data?.netCashFlow ?? 0} signed />}
                  />
                  <KpiCard
                    label="Portfolio ROI"
                    loading={isLoading}
                    value={formatPercent(data?.roi ?? 0, 1)}
                    hint={`Occupancy ${formatPercent(data?.occupancyPct ?? 0, 0)}`}
                  />
                </section>

                <div className="grid gap-4 lg:grid-cols-3">
                  <SectionCard
                    title="Profit Performance"
                    description="Net profit across the last 12 months."
                    className="lg:col-span-2"
                  >
                    <ProfitTrendChart data={data?.trend ?? []} />
                  </SectionCard>

                  <SectionCard title="Income vs Expenses" description="Monthly comparison.">
                    <IncomeVsExpenseChart data={data?.trend ?? []} />
                  </SectionCard>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <SectionCard title="Total Invested">
                    <div className="flex items-end justify-between">
                      <Money value={data?.totalInvested ?? 0} className="text-2xl font-semibold" />
                      <Wallet className="size-5 text-muted-foreground" />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Combined purchase price and renovation across the portfolio.
                    </p>
                  </SectionCard>
                  <SectionCard title="Annualised Cash Flow">
                    <div className="flex items-end justify-between">
                      <Money
                        value={(data?.netCashFlow ?? 0) * 12}
                        signed
                        className="text-2xl font-semibold"
                      />
                      <Sparkles className="size-5 text-muted-foreground" />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Projection based on the current month's net cash flow.
                    </p>
                  </SectionCard>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
