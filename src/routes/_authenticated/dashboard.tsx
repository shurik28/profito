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
import {
  HealthCard,
  getHealth,
  useHealthDismissed,
} from "@/features/portfolio/components/PortfolioHealthCard";
import { AddAssetMenu } from "@/features/portfolio/components/AddAssetMenu";
import { PortfolioOverview } from "@/features/portfolio/components/PortfolioOverview";
import { usePortfolio } from "@/features/portfolio/hooks/use-portfolio";
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";
import { getPortfolioHints, type PortfolioHint } from "@/features/analytics/logic/portfolio-hints";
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

/** Turns a portfolio hint into one short sentence. */
function hintText(h: PortfolioHint, tr: typeof t): string {
  switch (h.kind) {
    case "concentration": {
      const cat = ASSET_CATEGORIES.find((c) => c.id === h.category);
      return tr("hint.concentration", {
        pct: `${h.pct}%`,
        category: cat ? tr(cat.labelKey) : h.category,
      });
    }
    case "idle_cash":
      return tr("hint.idleCash", { pct: `${h.pct}%` });
    case "crypto_heavy":
      return tr("hint.cryptoHeavy", { pct: `${h.pct}%` });
    case "no_long_term_growth":
      return tr("hint.noLongTermGrowth");
  }
}

function DashboardPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });
  const propertiesCount = data?.properties.length ?? 0;
  const health = useHealthDismissed();
  const { summary } = usePortfolio();
  const hints = getPortfolioHints(summary).map((h) => hintText(h, t));

  return (
    <>
      <TopBar
        title={t("dash.portfolio")}
        description={t("dash.descAll")}
        action={<AddAssetMenu />}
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
        ) : (
          <>
            {!health.dismissed && (
              <HealthCard
                health={getHealth(data)}
                loading={false}
                onDismiss={health.dismiss}
                hints={hints}
              />
            )}
            <PortfolioOverview data={data!} />
          </>
        )}
      </main>
    </>
  );
}
