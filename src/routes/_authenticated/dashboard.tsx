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
  CalendarClock,
} from "lucide-react";

import { TopBar } from "@/components/shared/TopBar";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { SectionCard } from "@/components/shared/SectionCard";
import { Money } from "@/components/shared/Money";
import { EmptyState } from "@/components/shared/EmptyState";
import { PropertyCard } from "@/features/properties/components/PropertyCard";
import { ActivityTimeline } from "@/features/dashboard/components/ActivityTimeline";
import { ProfitTrendChart } from "@/features/analytics/components/charts/ProfitTrendChart";
import { IncomeVsExpenseChart } from "@/features/analytics/components/charts/IncomeVsExpenseChart";
import { AppreciationChart } from "@/features/analytics/components/charts/AppreciationChart";
import { OnboardingHero } from "@/features/dashboard/components/OnboardingHero";
import { VerifyEmailBanner } from "@/components/shared/VerifyEmailBanner";
import {
  UpdateRentDialog,
  type RentPeriod,
} from "@/features/properties/components/UpdateRentDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { getDashboard, type DashboardData } from "@/features/dashboard/services/dashboard";
import { formatPercent } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { useCurrency, useProfile } from "@/hooks/use-profile";
import { usePropertyPhoto } from "@/features/properties/hooks/use-property-photo";
import { ExpenseFormDialog } from "@/features/expenses/components/ExpenseFormDialog";
import { PropertyFormDialog } from "@/features/properties/components/PropertyFormDialog";
import {
  USAGE_STATUS_LABELS,
  type UsageStatus,
  updateProperty,
  type Property,
} from "@/features/properties/services/properties";
import { createIncome, type Income } from "@/features/expenses/services/income";
import { type Expense, type RecurringExpense } from "@/features/expenses/services/expenses";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useTranslation, t } from "@/shared/i18n";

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

function Greeting() {
  const { data: profile } = useProfile();
  const { t } = useTranslation();
  const hour = new Date().getHours();
  const key =
    hour < 12 ? "dash.greetMorning" : hour < 18 ? "dash.greetAfternoon" : "dash.greetEvening";
  const name = profile?.full_name?.trim().split(/\s+/)[0];
  return (
    <h2 className="animate-rise text-3xl font-semibold tracking-tight sm:text-4xl">
      {t(key)}
      {name ? `, ${name}` : ""}
    </h2>
  );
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

  if (loading) return <Skeleton className="h-44 w-full rounded-card" />;

  const circumference = 2 * Math.PI * 28;
  const dash = (health.score / 100) * circumference;

  return (
    <div
      className={cn(
        "surface-card animate-rise relative overflow-hidden rounded-card bg-gradient-to-br p-5 sm:p-6",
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
    <div className="surface-card rounded-card p-5">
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
      const { addPhotosToProperty } = await import("@/features/properties/services/properties");
      return addPhotosToProperty(property.id, files);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", property.id] });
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
              <p className="text-sm font-medium text-foreground">{t("dialog.clickToSelect")}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{t("dialog.photoLimits")}</p>
            </div>
          </label>

          {/* Previews grid */}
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
                    {t("dialog.remove")}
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

function SinglePropertyDashboard({ data }: { data: DashboardData }) {
  const { t } = useTranslation();
  const [editOpen, setEditOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [rentOpen, setRentOpen] = useState(false);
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
      ? t("dialog.rented")
      : t("dialog.notRented");

  const healthHeadline =
    cf > 0
      ? t("dash.health.perfWell")
      : cf === 0
        ? t("dash.health.perfEven")
        : t("dash.health.perfLow");

  const healthBody =
    cf > 0
      ? t("dash.health.bodyWell")
      : cf === 0
        ? t("dash.health.bodyEven")
        : t("dash.health.bodyLow");

  const healthExplanation = cf > 0 ? t("dash.health.expWell") : t("dash.health.expEven");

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
    tips.push(t("dash.tip.strongCF"));
  } else if (cf < 0) {
    tips.push(t("dash.tip.negCF"));
  }
  if (!p.estimated_value && !p.current_value) {
    tips.push(t("dash.tip.noVal"));
  }
  if (!p.area_sqm || !p.rooms) {
    tips.push(t("dash.tip.noDetails"));
  }
  if (!p.photo_url) {
    tips.push(t("dash.tip.noPhotos"));
  }
  if (tips.length < 3) {
    tips.push(t("dash.tip.recExp"));
  }

  return (
    <div className="space-y-6">
      {/* Subtle Premium Banner */}
      <div className="rounded-2xl border bg-muted/40 p-4 border-border/60">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-primary animate-pulse" />
              {t("dash.premiumTitle")}
            </h4>
            <p className="text-[11px] text-muted-foreground leading-normal max-w-2xl">
              {t("dash.premiumDesc")}
            </p>
          </div>
          <Button
            asChild
            size="sm"
            variant="secondary"
            className="shrink-0 rounded-xl h-8 text-xs px-3"
          >
            <Link to="/analytics">{t("dash.explorePremium")}</Link>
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
            <span>{t("dash.editDetails")}</span>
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
            <span>{t("dash.addPhoto")}</span>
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
              <span>{t("dash.viewDetails")}</span>
            </div>
          </div>
          <span
            className={cn(
              "absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-[10px] font-semibold backdrop-blur shadow-sm",
              p.usage_status === "rented" || occupiedLabel === t("dialog.rented")
                ? "text-success"
                : "text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                p.usage_status === "rented" || occupiedLabel === t("dialog.rented")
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
              {t("dash.overview")}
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
                {t("dash.size")}{" "}
                <span className="font-semibold text-foreground">{p.area_sqm} m²</span>
              </div>
            )}
            {p.rooms && (
              <div>
                {t("dash.rooms")} <span className="font-semibold text-foreground">{p.rooms}</span>
              </div>
            )}
            {p.furnished && (
              <div>
                {t("dash.furnished")}{" "}
                <span className="font-semibold text-foreground">{t("dash.yes")}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Key Metrics Row */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Monthly Income" value={<Money value={inc} />} hint={t("dash.fromActive")} />
        <KpiCard
          label="Monthly Expenses"
          value={<Money value={exp} />}
          hint={t("dash.opAndMortgage")}
        />
        <KpiCard
          label="Monthly Profit"
          value={
            p.usage_status && p.usage_status !== "rented" ? (
              <span className="text-muted-foreground font-medium text-lg">
                {t("dash.noActiveIncome")}
              </span>
            ) : cf === 0 ? (
              <span className="text-muted-foreground">{t("dash.breakEven")}</span>
            ) : (
              <span className={cf > 0 ? "text-success" : "text-destructive"}>
                {cf > 0 ? "+" : ""}
                <Money value={cf} />
              </span>
            )
          }
          hint={t("dash.netMonthly")}
        />
        <KpiCard
          label="Estimated Value"
          value={
            <Money value={Number(p.estimated_value ?? p.current_value ?? p.purchase_price ?? 0)} />
          }
          hint={t("dash.latestValuation")}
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
                <Heart className="size-3.5" /> {t("dash.perfTitle")}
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
              {t("dash.monthlySummary")}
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
                <span className="text-foreground font-semibold">{t("dash.netProfit")}</span>
                <span className="text-foreground">
                  <Money value={cf} signed />
                </span>
              </div>
            </div>
            {cf > 0 && (
              <p className="text-xs text-muted-foreground bg-muted/40 rounded-xl p-3 border border-border/20">
                💡 {t("dash.keepPct").replace("{pct}", pct.toString())}
              </p>
            )}
          </div>
        </div>

        {/* Investment Tips column */}
        <div className="flex flex-col justify-between rounded-3xl border bg-card p-6 space-y-4 shadow-sm">
          <div className="space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-primary" />
              <span>{t("dash.invTips")}</span>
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
            💡 {t("dash.tipsGen")}
          </div>
        </div>
      </div>

      {/* 3.5 Appreciation Chart */}
      <div className="rounded-3xl border bg-card p-6 shadow-sm">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
          {t("dash.valueVsYield" as any) || "Asset Value & Yield"}
        </h4>
        <AppreciationChart property={p} />
      </div>

      {/* 4. Recent Activity Timeline */}
      <div className="rounded-3xl border bg-card p-6 shadow-sm">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-6">
          {t("dash.invTimeline")}
        </h4>
        <ActivityTimeline
          events={data.recentEvents ?? []}
          limit={5}
          properties={data.properties}
          onEditProperty={() => setEditOpen(true)}
          onEditRent={() => setRentOpen(true)}
        />
      </div>

      <PropertyFormDialog property={p} open={editOpen} onOpenChange={setEditOpen} />
      <QuickPhotoDialog property={p} open={photoOpen} onOpenChange={setPhotoOpen} />
      <UpdateRentDialog property={p} open={rentOpen} onOpenChange={setRentOpen} />
    </div>
  );
}

function PreviewCard({
  title,
  description,
  list,
}: {
  title: string;
  description: string;
  list: string[];
}) {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl border border-dashed border-border/60 bg-muted/20 p-5 relative overflow-hidden group">
      <div className="absolute top-3 right-3">
        <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary uppercase tracking-wider">
          {t("dash.comingSoon")}
        </span>
      </div>
      <h4 className="font-semibold text-foreground pr-20">{title}</h4>
      <p className="text-xs text-muted-foreground mt-1 mb-4">{description}</p>
      <ul className="space-y-1.5">
        {list.map((item) => (
          <li key={item} className="text-xs text-muted-foreground flex items-center gap-1.5">
            <div className="size-1 shrink-0 bg-primary/40 rounded-full" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
function DashboardPage() {
  const { t } = useTranslation();
  const [advanced, setAdvanced] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  const [editPropertyId, setEditPropertyId] = useState<string | null>(null);
  const [editRentPropertyId, setEditRentPropertyId] = useState<string | null>(null);
  const [editingRentPeriod, setEditingRentPeriod] = useState<RentPeriod | null>(null);

  const propertiesCount = data?.properties.length ?? 0;
  const health = getHealth(data);
  const allProperties = data?.byProperty ?? [];

  const editProperty = allProperties.find((p) => p.property.id === editPropertyId)?.property;
  const editRentProperty = allProperties.find(
    (p) => p.property.id === editRentPropertyId,
  )?.property;

  const cf = data?.netCashFlow ?? 0;
  const inc = data?.monthlyIncome ?? 0;
  const exp = data?.monthlyExpenses ?? 0;
  const yearlyProfit = cf * 12;

  const totalValue = data?.totalValue ?? 0;
  const combinedPurchasePrice = allProperties.reduce(
    (sum, p) => sum + Number(p.property.purchase_price ?? 0),
    0,
  );
  const portfolioGain = totalValue - combinedPurchasePrice;
  const portfolioGainPct =
    combinedPurchasePrice > 0 ? (portfolioGain / combinedPurchasePrice) * 100 : 0;

  return (
    <>
      <TopBar
        title={propertiesCount === 1 ? t("dash.overview") : t("dash.portfolio")}
        description={
          propertiesCount === 1
            ? t("dash.descSingle")
            : t("dash.descMultiple", { n: propertiesCount })
        }
        action={
          <PropertyFormDialog
            trigger={
              <Button size="sm">
                <Plus className="size-4" /> {t("dash.addProperty")}
              </Button>
            }
          />
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <VerifyEmailBanner />

        {!isLoading && propertiesCount > 0 && <Greeting />}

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
            {/* Hero: KPI summary */}
            <section className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label={t("dash.portValue")}
                tone="royal"
                delay={0}
                tooltip={t("dash.portValueTooltip")}
                value={<Money value={totalValue} />}
                hint={
                  combinedPurchasePrice > 0 ? (
                    <div className="flex items-center gap-1.5">
                      <div
                        className={cn(
                          "font-semibold tabular-nums",
                          portfolioGain > 0
                            ? "text-success"
                            : portfolioGain < 0
                              ? "text-destructive"
                              : "text-muted-foreground",
                        )}
                      >
                        {portfolioGain > 0 ? "+" : ""}
                        <Money value={portfolioGain} /> ({portfolioGain > 0 ? "+" : ""}
                        {formatPercent(portfolioGainPct, 1)})
                      </div>
                      <span className="text-muted-foreground font-normal">{t("dash.growth")}</span>
                    </div>
                  ) : (
                    `${propertiesCount} ${t("dash.properties")}`
                  )
                }
              />
              <KpiCard
                label={t("dash.monthlyIncome")}
                tone="teal"
                delay={60}
                value={<Money value={inc} />}
                hint={t("dash.totPortIncome")}
              />
              <KpiCard
                label={t("dash.monthlyExpenses")}
                tone="default"
                delay={120}
                value={<Money value={exp} />}
                hint={t("dash.totPortExpenses")}
              />
              <KpiCard
                label={t("dash.netCashFlow")}
                tone="navy"
                delay={180}
                value={
                  data?.byProperty.every(
                    (p) => p.property.usage_status && p.property.usage_status !== "rented",
                  ) ? (
                    <span className="text-muted-foreground font-medium text-lg">
                      {t("dash.noActiveIncome")}
                    </span>
                  ) : cf === 0 ? (
                    <span className="text-muted-foreground">{t("dash.breakEven")}</span>
                  ) : (
                    <span className={cf > 0 ? "text-success" : "text-destructive"}>
                      {cf > 0 ? "+" : ""}
                      <Money value={cf} />
                    </span>
                  )
                }
                hint={t("dash.netPortCashFlow")}
              />
            </section>

            <HealthCard health={health} loading={isLoading} />

            {/* Properties */}
            <SectionCard title={t("dash.yourProps")} description={t("dash.primaryNav")}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {allProperties.map((stat) => (
                  <PropertyCard key={stat.property.id} stat={stat} />
                ))}
              </div>
            </SectionCard>

            {/* Recent Activity Timeline */}
            <div className="rounded-3xl border bg-card p-6 shadow-sm mt-8">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-6">
                {t("dash.invTimeline")}
              </h4>
              <ActivityTimeline
                events={data?.recentEvents ?? []}
                limit={5}
                properties={data?.properties ?? []}
                onEditProperty={(pid) => setEditPropertyId(pid ?? null)}
                onEditRent={(pid, event) => {
                  setEditRentPropertyId(pid ?? null);
                  if (event?.id?.startsWith("rent_")) {
                    const periodIdOrIdx = event.id.replace("rent_", "");
                    const prop = data?.byProperty.find((p) => p.property.id === pid)?.property;
                    if (prop && prop.rental_periods) {
                      let period = prop.rental_periods.find((p) => p.id === periodIdOrIdx);
                      if (!period) {
                        period = prop.rental_periods.find(
                          (p) =>
                            new Date(p.startDate).toISOString() ===
                            new Date(event.occurred_at).toISOString(),
                        );
                      }
                      setEditingRentPeriod(period ?? null);
                    } else setEditingRentPeriod(null);
                  } else setEditingRentPeriod(null);
                }}
              />
            </div>

            {/* Advanced Investment Analytics CTA */}
            <div className="flex items-center justify-between rounded-2xl border bg-muted/30 p-4">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 size-4 text-primary" />
                <div>
                  <h3 className="text-sm font-medium">{t("dash.advInvAnalytics")}</h3>
                  <p className="text-xs text-muted-foreground">{t("dash.advInvAnalyticsDesc")}</p>
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setAdvanced(!advanced)}>
                {advanced ? t("dash.hidePreview") : t("dash.seeComing")}
              </Button>
            </div>

            {/* Advanced features preview (hidden by default) */}
            {advanced && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <PreviewCard
                  title="Rental Growth"
                  description="Track how rental income changes over time."
                  list={["Rent increase history", "Rental growth trends", "Yield improvements"]}
                />
                <PreviewCard
                  title="Property Appreciation"
                  description="Monitor how your property's value changes."
                  list={["Value history", "Appreciation trends", "Capital growth"]}
                />
                <PreviewCard
                  title="Total Return"
                  description="Combine rental income and property appreciation."
                  list={["Rental Income +", "Property Value Growth =", "Total Return"]}
                />
                <PreviewCard
                  title="Payback Progress"
                  description="Understand how much of your investment has been recovered."
                  list={["Recovered Capital", "Remaining Capital", "Payback Progress"]}
                />
                <PreviewCard
                  title="Market Intelligence"
                  description="Track market trends in your region."
                  list={["Regional growth", "Market benchmarks", "Property performance vs market"]}
                />
                <PreviewCard
                  title="Inflation-Adjusted Returns"
                  description="Understand real investment performance."
                  list={["Nominal Return", "Real Return", "Inflation Impact"]}
                />
              </div>
            )}
          </>
        )}
      </main>

      {editProperty && (
        <PropertyFormDialog
          property={editProperty}
          open={!!editPropertyId}
          onOpenChange={(open) => !open && setEditPropertyId(null)}
        />
      )}
      {editRentProperty && (
        <UpdateRentDialog
          property={editRentProperty}
          open={!!editRentPropertyId}
          onOpenChange={(open) => !open && setEditRentPropertyId(null)}
          editingPeriod={editingRentPeriod || undefined}
        />
      )}
    </>
  );
}
