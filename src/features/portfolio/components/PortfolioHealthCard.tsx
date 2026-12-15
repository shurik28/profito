import { Heart } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { type DashboardData } from "@/features/dashboard/services/dashboard";
import { cn } from "@/shared/lib/utils";
import { type Income } from "@/features/expenses/services/income";

export type Health = {
  score: number; // 0-100
  tone: "great" | "good" | "watch" | "low";
  headline: string;
  body: string;
};

export function getHealth(d: DashboardData | undefined): Health {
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

export function HealthCard({ health, loading }: { health: Health; loading: boolean }) {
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
