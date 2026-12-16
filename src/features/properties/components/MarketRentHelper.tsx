import { Sparkles, TrendingDown, CheckCircle2 } from "lucide-react";
import { Money } from "@/components/shared/Money";

export function MarketRentHelper({
  actualMonthlyRent,
  estimatedMonthlyRent,
}: {
  actualMonthlyRent: number;
  estimatedMonthlyRent: number | null | undefined;
}) {
  if (!estimatedMonthlyRent || estimatedMonthlyRent <= 0) {
    return (
      <div className="rounded-xl border bg-muted/30 p-4 text-sm">
        <div className="flex items-center gap-2 font-medium">
          <Sparkles className="size-4 text-primary" />
          Estimated Market Rent
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Add an estimated market rent to compare your performance against the local benchmark.
          Future premium features will include AI-powered rental market analysis.
        </p>
      </div>
    );
  }

  const ratio = actualMonthlyRent / estimatedMonthlyRent;
  const close = ratio >= 0.95 && ratio <= 1.1;
  // No rent yet (not rented): being "below market" would be meaningless.
  const below = actualMonthlyRent > 0 && ratio < 0.95;
  const above = ratio > 1.1;

  return (
    <div className="rounded-xl border bg-card p-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Estimated market rent
          </div>
          <div className="mt-0.5 font-semibold tabular-nums">
            <Money value={estimatedMonthlyRent} />
            <span className="ml-1 text-xs font-normal text-muted-foreground">/ mo</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Your rent</div>
          <div className="mt-0.5 font-semibold tabular-nums">
            <Money value={actualMonthlyRent} />
          </div>
        </div>
      </div>
      {actualMonthlyRent > 0 && (
        <div className="mt-3 flex items-center gap-2 text-xs">
          {close && (
            <>
              <CheckCircle2 className="size-3.5 text-success" />
              <span className="text-success">Your rent is close to market pricing.</span>
            </>
          )}
          {below && (
            <>
              <TrendingDown className="size-3.5 text-warning" />
              <span className="text-warning">
                Your rent appears below market average ({Math.round((1 - ratio) * 100)}% below).
              </span>
            </>
          )}
          {above && (
            <>
              <Sparkles className="size-3.5 text-primary" />
              <span className="text-primary">
                Your rent is above local estimates ({Math.round((ratio - 1) * 100)}% above).
              </span>
            </>
          )}
        </div>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Future premium features will include AI-powered rental market analysis.
      </p>
    </div>
  );
}
