import { Money } from "@/components/shared/Money";
import { SectionCard } from "@/components/shared/SectionCard";
import { ASSET_CATEGORIES } from "@/features/portfolio/categories";
import { useGrowth } from "@/features/portfolio/hooks/use-growth";
import { usePortfolio } from "@/features/portfolio/hooks/use-portfolio";
import { useTranslation } from "@/shared/i18n";
import type { GrowthPeriod } from "../../logic/growth";
import { getPortfolioHints, type PortfolioHint } from "../../logic/portfolio-hints";
import { getPracticalInsights, type PracticalInsight } from "../../logic/practical-insights";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 text-sm">
      <span className="min-w-0 text-muted-foreground">{label}</span>
      <span className="shrink-0 whitespace-nowrap text-right text-base font-semibold">
        {children}
      </span>
    </div>
  );
}

/** A few plain facts the owner needs: what is theirs, what was earned, what is left, when it pays back. */
export function WorthKnowing({ period }: { period: GrowthPeriod }) {
  const { t } = useTranslation();
  const { summary } = usePortfolio();
  const periodQ = useGrowth(period);
  const monthQ = useGrowth("month");
  const yearQ = useGrowth("year");
  const allQ = useGrowth("all");

  const total = periodQ.data?.total;
  const month = monthQ.data?.total;
  if (!total || !month || !yearQ.data || !allQ.data) return null;

  const re = yearQ.data.byCategory.real_estate;
  const insights = getPracticalInsights({
    period: { contributed: total.contributed, gain: total.gain },
    month: { income: month.income, expenses: month.expenses },
    realEstate: {
      invested: allQ.data.byCategory.real_estate.contributed,
      yearlyNet: re.income - re.expenses,
    },
  });
  const hints = getPortfolioHints(summary).map((h) => hintText(h, t));
  if (insights.length === 0 && hints.length === 0) return null;

  return (
    <SectionCard title={t("an.know")} description={t("an.knowHint")}>
      <div className="divide-y">
        {insights.map((i) => (
          <InsightRow key={i.kind} i={i} />
        ))}
      </div>
      {hints.length > 0 && (
        <ul className="mt-3 space-y-2 rounded-xl bg-muted/30 p-4 text-sm text-muted-foreground">
          {hints.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function InsightRow({ i }: { i: PracticalInsight }) {
  const { t } = useTranslation();
  switch (i.kind) {
    case "put_in":
      return (
        <Row label={t("an.know.putIn")}>
          <Money value={i.amount} />
        </Row>
      );
    case "earned":
      return (
        <Row label={t("an.know.earned")}>
          <Money value={i.amount} signed />
        </Row>
      );
    case "month_left":
      return (
        <Row label={t("an.know.monthLeft")}>
          <Money value={i.amount} signed />
        </Row>
      );
    case "payback":
      return (
        <Row label={t("an.know.payback")}>
          {t("calc.payback.years", { n: String(Math.round(i.years * 10) / 10) })}
        </Row>
      );
    case "payback_none":
      return <Row label={t("an.know.payback")}>{t("calc.payback.none")}</Row>;
  }
}

function hintText(h: PortfolioHint, t: ReturnType<typeof useTranslation>["t"]): string {
  switch (h.kind) {
    case "concentration": {
      const cat = ASSET_CATEGORIES.find((c) => c.id === h.category);
      return t("hint.concentration", {
        pct: `${h.pct}%`,
        category: cat ? t(cat.labelKey) : h.category,
      });
    }
    case "idle_cash":
      return t("hint.idleCash", { pct: `${h.pct}%` });
    case "crypto_heavy":
      return t("hint.cryptoHeavy", { pct: `${h.pct}%` });
    case "no_long_term_growth":
      return t("hint.noLongTermGrowth");
  }
}
