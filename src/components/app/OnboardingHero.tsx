import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Sparkles, Plus, Loader2, ArrowRight } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { seedDemoData } from "@/services/demo";

export function OnboardingHero() {
  const qc = useQueryClient();
  const seed = useMutation({
    mutationFn: seedDemoData,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Demo portfolio loaded", {
        description: "Two properties with 12 months of activity are ready to explore.",
      });
    },
    onError: (e: Error) => toast.error("Could not load demo data", { description: e.message }),
  });

  return (
    <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-background via-background to-muted/40 p-6 sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -left-16 size-72 rounded-full bg-emerald-500/10 blur-3xl"
      />
      <div className="relative grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border bg-background/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur">
            <Sparkles className="size-3" />
            Welcome to Profito
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Your private investment desk.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Track cash flow, ROI and occupancy across every property in one calm,
            premium dashboard. Start with a real demo portfolio or add your first
            property in under a minute.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/onboarding">
                <Sparkles className="size-4" /> Start guided setup
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/properties">
                <Plus className="size-4" /> Add property manually
              </Link>
            </Button>
            <Button
              variant="ghost"
              onClick={() => seed.mutate()}
              disabled={seed.isPending}
            >
              {seed.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ArrowRight className="size-4" />
              )}
              Load demo portfolio
            </Button>
          </div>

        </div>

        <ul className="grid gap-3 text-sm">
          {[
            { t: "Live cash flow", d: "Income vs expenses, every month, every property." },
            { t: "ROI & IRR", d: "Inflation-adjusted returns out of the box." },
            { t: "Calm UI", d: "Built for clarity, not enterprise clutter." },
          ].map((f) => (
            <li
              key={f.t}
              className="flex items-start gap-3 rounded-xl border bg-background/60 p-3 backdrop-blur"
            >
              <ArrowRight className="mt-0.5 size-4 text-primary" />
              <div>
                <div className="text-sm font-medium">{f.t}</div>
                <div className="text-xs text-muted-foreground">{f.d}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
