import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ArrowRight, LineChart, Receipt, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TrustSection } from "@/components/landing/TrustSection";
import { supabase } from "@/integrations/supabase/client";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Profito — Real estate investment intelligence" },
      {
        name: "description",
        content:
          "Track portfolio value, cash flow, ROI and expenses across every property.",
      },
    ],
  }),
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="text-lg font-semibold tracking-tight">Profito</span>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/signup">
              Get started <ArrowRight className="ml-1 size-3.5" />
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pt-16 pb-24 sm:pt-24">
        <section className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            Investor-grade analytics
          </span>
          <h1 className="mt-6 text-balance text-5xl font-semibold tracking-tight sm:text-6xl">
            Track your real estate portfolio like a private banker.
          </h1>
          <p className="mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
            Profito turns scattered spreadsheets into a calm, precise view of cash flow,
            ROI, and long-term performance — across every property you own.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/signup">Get started — free</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </section>

        <section className="mt-24 grid gap-6 sm:grid-cols-3">
          {[
            {
              icon: Wallet,
              title: "Portfolio at a glance",
              body: "Live cash flow, ROI and occupancy across every property.",
            },
            {
              icon: Receipt,
              title: "Expenses, organised",
              body: "Categorised, recurring, monthly or yearly — never lose a receipt.",
            },
            {
              icon: LineChart,
              title: "Investor-grade analytics",
              body: "Cap rate, IRR, payback, inflation-adjusted returns.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border bg-card p-6 ring-1 ring-black/[0.02] dark:ring-white/[0.04]"
            >
              <f.icon className="size-5 text-primary" />
              <h3 className="mt-4 text-sm font-medium">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </section>

        <TrustSection />
      </main>


      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Profito</span>
          <span>Built for investors.</span>
        </div>
      </footer>
    </div>
  );
}
