import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { ArrowRight, LineChart, Receipt, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TrustSection } from "@/features/landing/components/TrustSection";
import { supabase } from "@/shared/supabase/client";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Profito — Real estate investment intelligence" },
      {
        name: "description",
        content:
          "Track portfolio value, cash flow, ROI and expenses across every property with Profito's premium investment intelligence.",
      },
      { property: "og:title", content: "Profito — Real estate investment intelligence" },
      {
        property: "og:description",
        content:
          "Track portfolio value, cash flow, ROI and expenses across every property with Profito.",
      },
      { property: "og:url", content: "https://profito.lovable.app/" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://profito.lovable.app/" }],
  }),
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  component: LandingPage,
});

function LandingPage() {
  const { t } = useTranslation();
  const features = [
    { icon: Wallet, title: t("landing.feature1.title"), body: t("landing.feature1.body") },
    { icon: Receipt, title: t("landing.feature2.title"), body: t("landing.feature2.body") },
    { icon: LineChart, title: t("landing.feature3.title"), body: t("landing.feature3.body") },
  ];

  // A stale hint (signed out or expired session) must not leave the loader up forever.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) document.documentElement.removeAttribute("data-session");
    });
  }, []);

  return (
    <>
      {/* Shown instead of the landing page while a signed-in visitor is sent to the app. */}
      <div className="session-loader fixed inset-0 items-center justify-center bg-background">
        <div className="size-6 animate-spin rounded-full border-2 border-muted border-t-primary" />
      </div>
      <LandingContent features={features} />
    </>
  );
}

function LandingContent({
  features,
}: {
  features: { icon: typeof Wallet; title: string; body: string }[];
}) {
  const { t } = useTranslation();
  return (
    <div className="landing-root min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="text-lg font-semibold tracking-tight">Profito</span>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">{t("landing.signIn")}</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/start">
              {t("landing.getStarted")} <ArrowRight className="ml-1 size-3.5" />
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pt-16 pb-24 sm:pt-24">
        <section className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            {t("landing.eyebrow")}
          </span>
          <h1 className="mt-6 text-balance text-5xl font-semibold tracking-tight sm:text-6xl">
            {t("landing.title")}
          </h1>
          <p className="mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
            {t("landing.subtitle")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/start">{t("landing.cta")}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/login">{t("landing.signIn")}</Link>
            </Button>
          </div>
        </section>

        <section className="mt-24 grid gap-6 sm:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border bg-card p-6 ring-1 ring-black/[0.02] dark:ring-white/[0.04]"
            >
              <f.icon className="size-5 text-primary" />
              <h2 className="mt-4 text-sm font-medium">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </section>

        <TrustSection />
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Profito</span>
          <span>{t("landing.footer.built")}</span>
        </div>
      </footer>
    </div>
  );
}
