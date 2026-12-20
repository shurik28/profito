import { Link } from "@tanstack/react-router";
import { Building2, Pencil } from "lucide-react";
import { useState, useMemo } from "react";
import type { PropertyStat } from "@/features/dashboard/services/dashboard";
import { Money } from "@/components/shared/Money";
import { formatPercent } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { usePropertyPhoto } from "@/features/properties/hooks/use-property-photo";
import { Button } from "@/components/ui/button";
import { PropertyFormDialog } from "./PropertyFormDialog";
import { USAGE_STATUS_LABELS, type UsageStatus } from "@/features/properties/services/properties";
import { computeHealth, dataCompletenessPct } from "@/features/analytics/logic/health";
import { HealthScoreBadge } from "./HealthScoreBadge";

export function PropertyCard({ stat }: { stat: PropertyStat }) {
  const p = stat.property;
  const { data: photoUrl } = usePropertyPhoto(p.photo_url);
  const [editOpen, setEditOpen] = useState(false);

  const health = useMemo(() => {
    return computeHealth({
      property: p,
      monthlyIncome: stat.monthlyIncome,
      monthlyExpenses: stat.monthlyExpenses,
      hasRecentIncome: stat.hasRecentIncome,
      expenseEntriesCount: stat.expenseEntriesCount,
    });
  }, [p, stat]);

  const completeness = useMemo(() => {
    return dataCompletenessPct(p);
  }, [p]);

  return (
    <div className="group relative overflow-hidden rounded-2xl border bg-card ring-1 ring-black/[0.02] transition hover:shadow-sm dark:ring-white/[0.04]">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
        <Link
          to="/properties/$propertyId"
          params={{ propertyId: p.id }}
          className="block size-full"
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={p.name}
              className="size-full object-cover transition group-hover:scale-[1.02]"
              loading="lazy"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <Building2 className="size-8" />
            </div>
          )}
        </Link>
        <UsageStatusBadge status={p.usage_status as UsageStatus | null} />
        {completeness >= 50 && (
          <div className="absolute left-3 bottom-3 shadow-sm rounded-full overflow-hidden bg-background/90 backdrop-blur ring-1 ring-black/[0.05]">
            <HealthScoreBadge label={health.label} score={health.score} size="sm" />
          </div>
        )}
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="absolute right-3 bottom-3 size-9 rounded-full bg-background/85 shadow-sm backdrop-blur transition-opacity opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          onClick={() => setEditOpen(true)}
          title="Edit property"
        >
          <Pencil className="size-4" />
        </Button>
      </div>
      <Link to="/properties/$propertyId" params={{ propertyId: p.id }} className="block">
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold">{p.name}</h3>
              {(p.city || p.address) && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {[p.city, p.country].filter(Boolean).join(", ") || p.address}
                </p>
              )}
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Value
              </div>
              <div className="text-sm font-semibold tabular-nums">
                <Money
                  value={Number(p.estimated_value ?? p.current_value ?? p.purchase_price ?? 0)}
                />
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t pt-4">
            <Metric label="Income">
              <Money value={stat.monthlyIncome} />
            </Metric>
            <Metric label="Cash flow">
              <Money value={stat.cashFlow} signed />
            </Metric>
            <Metric label="ROI">
              <span
                className={cn(
                  "tabular-nums",
                  stat.roi >= 0 ? "text-foreground" : "text-destructive",
                )}
              >
                {formatPercent(stat.roi, 1)}
              </span>
            </Metric>
          </div>
        </div>
      </Link>
      <PropertyFormDialog property={p} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  );
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 truncate text-xs font-medium">{children}</div>
    </div>
  );
}

function UsageStatusBadge({ status }: { status: UsageStatus | null }) {
  const isRented = status === "rented";
  const isUnset = !status;
  return (
    <span
      className={cn(
        "absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-background/85 px-2 py-0.5 text-[10px] font-medium backdrop-blur",
        isRented ? "text-success" : isUnset ? "text-muted-foreground" : "text-foreground",
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          isRented ? "bg-success" : isUnset ? "bg-muted-foreground" : "bg-primary/60",
        )}
      />
      {isUnset ? "Status not set" : USAGE_STATUS_LABELS[status]}
    </span>
  );
}

