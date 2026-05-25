import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Wallet,
  Receipt,
  Landmark,
  Sparkles,
  TrendingUp,
  PiggyBank,
  CalendarClock,
  RotateCcw,
  ChevronDown,
} from "lucide-react";

import { TopBar } from "@/components/app/TopBar";
import { Money } from "@/components/app/Money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { simulate, type CalculatorInputs } from "@/analytics/finance";
import { formatPercent } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/calculator")({
  head: () => ({ meta: [{ title: "Calculator — Profito" }] }),
  component: CalculatorPage,
});

type SimpleInputs = {
  purchasePrice: number;
  monthlyRent: number;
  monthlyExpenses: number;
  hasMortgage: boolean;
  downPaymentPct: number;
};

type AdvancedInputs = {
  interestRate: number;
  termYears: number;
  appreciationPct: number;
  inflationPct: number;
  rentGrowthPct: number;
  holdingYears: number;
  renovationCost: number;
};

const defaultSimple: SimpleInputs = {
  purchasePrice: 250000,
  monthlyRent: 1800,
  monthlyExpenses: 350,
  hasMortgage: true,
  downPaymentPct: 25,
};

const defaultAdvanced: AdvancedInputs = {
  interestRate: 6.5,
  termYears: 30,
  appreciationPct: 3,
  inflationPct: 3,
  rentGrowthPct: 2,
  holdingYears: 10,
  renovationCost: 0,
};

type StepDef = {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint: string;
};

function CalculatorPage() {
  const [simple, setSimple] = useState<SimpleInputs>(defaultSimple);
  const [advanced, setAdvanced] = useState<AdvancedInputs>(defaultAdvanced);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);

  const steps = useMemo<StepDef[]>(() => {
    const base: StepDef[] = [
      {
        id: "price",
        icon: Building2,
        title: "How much does the property cost?",
        hint: "The total price you'd pay for it today.",
      },
      {
        id: "rent",
        icon: Wallet,
        title: "How much rent could it bring in each month?",
        hint: "A realistic monthly rent — not the best case.",
      },
      {
        id: "expenses",
        icon: Receipt,
        title: "Roughly how much will it cost to run each month?",
        hint: "Utilities, maintenance, taxes, insurance — anything except the mortgage.",
      },
      {
        id: "mortgage",
        icon: Landmark,
        title: "Will you take a mortgage?",
        hint: "We'll estimate the loan based on a typical rate.",
      },
    ];
    if (simple.hasMortgage) {
      base.push({
        id: "down",
        icon: PiggyBank,
        title: "How much will you put down?",
        hint: "Your own money — the rest is the loan.",
      });
    }
    return base;
  }, [simple.hasMortgage]);

  const progress = ((step + (done ? 1 : 0)) / steps.length) * 100;

  const inputs: CalculatorInputs = useMemo(
    () => ({
      purchasePrice: simple.purchasePrice,
      renovationCost: advanced.renovationCost,
      downPaymentPct: simple.hasMortgage ? simple.downPaymentPct : 100,
      interestRate: simple.hasMortgage ? advanced.interestRate : 0,
      termYears: advanced.termYears,
      monthlyRent: simple.monthlyRent,
      monthlyExpenses: simple.monthlyExpenses,
      appreciationPct: advanced.appreciationPct,
      inflationPct: advanced.inflationPct,
      rentGrowthPct: advanced.rentGrowthPct,
      holdingYears: advanced.holdingYears,
    }),
    [simple, advanced],
  );

  const result = useMemo(() => simulate(inputs), [inputs]);

  const next = () => {
    if (step < steps.length - 1) setStep(step + 1);
    else setDone(true);
  };
  const back = () => {
    if (done) setDone(false);
    else if (step > 0) setStep(step - 1);
  };
  const restart = () => {
    setSimple(defaultSimple);
    setAdvanced(defaultAdvanced);
    setStep(0);
    setDone(false);
  };

  return (
    <>
      <TopBar
        title="Investment Calculator"
        description="A few quick questions — we'll handle the math."
      />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-10">
        {!done ? (
          <WizardView
            steps={steps}
            step={step}
            progress={progress}
            simple={simple}
            setSimple={setSimple}
            onNext={next}
            onBack={back}
          />
        ) : (
          <ResultsView
            result={result}
            simple={simple}
            advanced={advanced}
            setAdvanced={setAdvanced}
            onBack={back}
            onRestart={restart}
          />
        )}
      </main>
    </>
  );
}

/* ---------------- Wizard ---------------- */

function WizardView({
  steps,
  step,
  progress,
  simple,
  setSimple,
  onNext,
  onBack,
}: {
  steps: StepDef[];
  step: number;
  progress: number;
  simple: SimpleInputs;
  setSimple: (s: SimpleInputs) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const current = steps[step];
  const Icon = current.icon;

  const canContinue = (() => {
    switch (current.id) {
      case "price":
        return simple.purchasePrice > 0;
      case "rent":
        return simple.monthlyRent >= 0;
      case "expenses":
        return simple.monthlyExpenses >= 0;
      case "mortgage":
        return true;
      case "down":
        return simple.downPaymentPct >= 0 && simple.downPaymentPct <= 100;
      default:
        return true;
    }
  })();

  return (
    <div className="flex flex-1 flex-col">
      <div className="mb-6 flex items-center gap-3">
        <Progress value={progress} className="h-1.5" />
        <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
          {step + 1} / {steps.length}
        </span>
      </div>

      <div className="flex flex-1 flex-col rounded-3xl border bg-card p-6 ring-1 ring-black/[0.02] dark:ring-white/[0.04] sm:p-10">
        <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {current.title}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          {current.hint}
        </p>

        <div className="mt-8 flex-1">
          {current.id === "price" && (
            <MoneyInput
              value={simple.purchasePrice}
              onChange={(v) => setSimple({ ...simple, purchasePrice: v })}
              suggestions={[150_000, 250_000, 400_000, 600_000]}
            />
          )}
          {current.id === "rent" && (
            <MoneyInput
              value={simple.monthlyRent}
              onChange={(v) => setSimple({ ...simple, monthlyRent: v })}
              suggestions={[800, 1500, 2200, 3000]}
              suffix="/ month"
            />
          )}
          {current.id === "expenses" && (
            <MoneyInput
              value={simple.monthlyExpenses}
              onChange={(v) => setSimple({ ...simple, monthlyExpenses: v })}
              suggestions={[150, 300, 500, 800]}
              suffix="/ month"
            />
          )}
          {current.id === "mortgage" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <ChoiceCard
                selected={simple.hasMortgage}
                title="Yes, with a mortgage"
                description="I'll borrow part of the price."
                onClick={() => setSimple({ ...simple, hasMortgage: true })}
              />
              <ChoiceCard
                selected={!simple.hasMortgage}
                title="No, all cash"
                description="I'll pay the full amount upfront."
                onClick={() => setSimple({ ...simple, hasMortgage: false })}
              />
            </div>
          )}
          {current.id === "down" && (
            <div className="space-y-6">
              <div className="flex items-end justify-between">
                <span className="text-sm text-muted-foreground">
                  Down payment
                </span>
                <span className="text-3xl font-semibold tabular-nums">
                  {simple.downPaymentPct}%
                </span>
              </div>
              <Slider
                value={[simple.downPaymentPct]}
                min={5}
                max={100}
                step={1}
                onValueChange={(v) =>
                  setSimple({ ...simple, downPaymentPct: v[0] })
                }
              />
              <div className="rounded-xl bg-muted/50 px-4 py-3 text-sm">
                You'll put down{" "}
                <span className="font-semibold">
                  <Money
                    value={simple.purchasePrice * (simple.downPaymentPct / 100)}
                  />
                </span>{" "}
                and borrow{" "}
                <span className="font-semibold">
                  <Money
                    value={
                      simple.purchasePrice *
                      (1 - simple.downPaymentPct / 100)
                    }
                  />
                </span>
                .
              </div>
            </div>
          )}
        </div>

        <div className="mt-10 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={onBack}
            disabled={step === 0}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button
            type="button"
            size="lg"
            onClick={onNext}
            disabled={!canContinue}
            className="min-w-[140px]"
          >
            {step === steps.length - 1 ? "See results" : "Continue"}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function MoneyInput({
  value,
  onChange,
  suggestions,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  suggestions?: number[];
  suffix?: string;
}) {
  return (
    <div className="space-y-4">
      <div className="relative">
        <Input
          inputMode="decimal"
          value={value || ""}
          onChange={(e) => {
            const n = Number(e.target.value.replace(/[^\d.]/g, ""));
            onChange(Number.isFinite(n) ? n : 0);
          }}
          className="h-16 rounded-2xl text-center text-3xl font-semibold tabular-nums sm:text-4xl"
          placeholder="0"
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-5 flex items-center text-sm text-muted-foreground">
            {suffix}
          </span>
        )}
      </div>
      {suggestions && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(s)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition hover:border-primary hover:text-primary",
                value === s && "border-primary bg-primary/10 text-primary",
              )}
            >
              <Money value={s} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ChoiceCard({
  selected,
  title,
  description,
  onClick,
}: {
  selected: boolean;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-2xl border p-5 text-left transition hover:border-primary/60",
        selected
          ? "border-primary bg-primary/5 ring-2 ring-primary/40"
          : "border-border",
      )}
    >
      <div className="font-semibold">{title}</div>
      <div className="mt-1 text-sm text-muted-foreground">{description}</div>
    </button>
  );
}

/* ---------------- Results ---------------- */

function ResultsView({
  result,
  simple,
  advanced,
  setAdvanced,
  onBack,
  onRestart,
}: {
  result: ReturnType<typeof simulate>;
  simple: SimpleInputs;
  advanced: AdvancedInputs;
  setAdvanced: (a: AdvancedInputs) => void;
  onBack: () => void;
  onRestart: () => void;
}) {
  const score = scoreFromVerdict(result.verdict, result.roi);
  const verdictMeta = verdictCopy(result.verdict);

  return (
    <div className="space-y-6">
      <div
        className={cn(
          "rounded-3xl border p-6 sm:p-8",
          verdictMeta.bg,
        )}
      >
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" />
          Your investment summary
        </div>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          {verdictMeta.headline}
        </h2>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground sm:text-base">
          {verdictMeta.body}
        </p>

        <div className="mt-6 flex items-end gap-3">
          <div className="text-5xl font-semibold tabular-nums sm:text-6xl">
            {score}
          </div>
          <div className="pb-2 text-sm text-muted-foreground">/ 100</div>
        </div>
        <Progress value={score} className="mt-3 h-2" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <ResultCard
          icon={Wallet}
          label="Monthly profit"
          value={<Money value={result.monthlyCashFlow} signed />}
          hint="What's left after expenses & mortgage each month."
        />
        <ResultCard
          icon={TrendingUp}
          label="Yearly profit"
          value={<Money value={result.annualCashFlow} signed />}
          hint="Monthly profit × 12."
        />
        <ResultCard
          icon={CalendarClock}
          label="Estimated payback"
          value={
            result.paybackYears
              ? `${result.paybackYears.toFixed(1)} years`
              : "Not yet"
          }
          hint="Time to earn back your initial investment."
        />
        <ResultCard
          icon={Building2}
          label="Long-term growth"
          value={
            <Money
              value={
                result.yearly[result.yearly.length - 1]?.propertyValue ??
                simple.purchasePrice
              }
            />
          }
          hint={`Estimated property value in ${advanced.holdingYears} years.`}
        />
      </div>

      <div className="rounded-2xl border bg-card p-5 ring-1 ring-black/[0.02] dark:ring-white/[0.04]">
        <div className="text-sm font-semibold">Quick recap</div>
        <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
          <li>
            • Property price:{" "}
            <span className="text-foreground">
              <Money value={simple.purchasePrice} />
            </span>
          </li>
          <li>
            • Expected rent:{" "}
            <span className="text-foreground">
              <Money value={simple.monthlyRent} /> / mo
            </span>
          </li>
          <li>
            • Monthly costs:{" "}
            <span className="text-foreground">
              <Money value={simple.monthlyExpenses} /> / mo
            </span>
          </li>
          <li>
            • Financing:{" "}
            <span className="text-foreground">
              {simple.hasMortgage
                ? `Mortgage, ${simple.downPaymentPct}% down`
                : "All cash"}
            </span>
          </li>
          <li>
            • Your investment:{" "}
            <span className="text-foreground">
              <Money value={result.totalInvested} />
            </span>
          </li>
        </ul>
      </div>

      <AdvancedPanel
        result={result}
        advanced={advanced}
        setAdvanced={setAdvanced}
        hasMortgage={simple.hasMortgage}
      />

      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Edit answers
        </Button>
        <Button variant="outline" onClick={onRestart}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Start over
        </Button>
      </div>
    </div>
  );
}

function ResultCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5 ring-1 ring-black/[0.02] dark:ring-white/[0.04]">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function AdvancedPanel({
  result,
  advanced,
  setAdvanced,
  hasMortgage,
}: {
  result: ReturnType<typeof simulate>;
  advanced: AdvancedInputs;
  setAdvanced: (a: AdvancedInputs) => void;
  hasMortgage: boolean;
}) {
  const [open, setOpen] = useState(false);
  const update = <K extends keyof AdvancedInputs>(
    key: K,
    value: AdvancedInputs[K],
  ) => setAdvanced({ ...advanced, [key]: value });

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-2xl border bg-card ring-1 ring-black/[0.02] dark:ring-white/[0.04]">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <div>
              <div className="text-sm font-semibold">Advanced analysis</div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                For experienced investors — IRR, cap rate, assumptions.
              </div>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform",
                open && "rotate-180",
              )}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="space-y-6 border-t px-5 py-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <MiniMetric label="ROI" value={formatPercent(result.roi, 1)} />
              <MiniMetric
                label="Cap rate"
                value={formatPercent(result.capRate, 1)}
              />
              <MiniMetric
                label="IRR (w/ sale)"
                value={
                  result.irr !== null ? formatPercent(result.irr, 1) : "—"
                }
              />
              <MiniMetric
                label="Inflation-adj. yr 1"
                value={
                  <Money
                    value={result.yearly[0]?.realCashFlow ?? 0}
                    signed
                  />
                }
              />
              <MiniMetric
                label="Mortgage / mo"
                value={<Money value={result.monthlyMortgage} />}
              />
              <MiniMetric
                label="Total invested"
                value={<Money value={result.totalInvested} />}
              />
            </div>

            <div className="space-y-5">
              {hasMortgage && (
                <>
                  <SliderRow
                    label="Interest rate"
                    value={advanced.interestRate}
                    min={0}
                    max={15}
                    step={0.1}
                    suffix="%"
                    onChange={(v) => update("interestRate", v)}
                  />
                  <SliderRow
                    label="Loan term"
                    value={advanced.termYears}
                    min={5}
                    max={40}
                    step={1}
                    suffix=" yrs"
                    onChange={(v) => update("termYears", v)}
                  />
                </>
              )}
              <SliderRow
                label="Yearly appreciation"
                value={advanced.appreciationPct}
                min={-5}
                max={10}
                step={0.1}
                suffix="%"
                onChange={(v) => update("appreciationPct", v)}
              />
              <SliderRow
                label="Yearly rent growth"
                value={advanced.rentGrowthPct}
                min={0}
                max={10}
                step={0.1}
                suffix="%"
                onChange={(v) => update("rentGrowthPct", v)}
              />
              <SliderRow
                label="Inflation"
                value={advanced.inflationPct}
                min={0}
                max={10}
                step={0.1}
                suffix="%"
                onChange={(v) => update("inflationPct", v)}
              />
              <SliderRow
                label="Holding period"
                value={advanced.holdingYears}
                min={1}
                max={30}
                step={1}
                suffix=" yrs"
                onChange={(v) => update("holdingYears", v)}
              />
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Renovation budget
                </Label>
                <Input
                  inputMode="decimal"
                  value={advanced.renovationCost || ""}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/[^\d.]/g, ""));
                    update("renovationCost", Number.isFinite(n) ? n : 0);
                  }}
                />
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border">
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left">Year</th>
                      <th className="px-3 py-2 text-right">Cash flow</th>
                      <th className="px-3 py-2 text-right">Cumulative</th>
                      <th className="px-3 py-2 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.yearly.map((y) => (
                      <tr key={y.year} className="border-t">
                        <td className="px-3 py-1.5">{y.year}</td>
                        <td className="px-3 py-1.5 text-right">
                          <Money value={y.cashFlow} signed />
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <Money value={y.cumulativeCashFlow} signed />
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <Money value={y.propertyValue} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

function MiniMetric({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-muted/40 px-3 py-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <span className="text-xs font-medium tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onChange(v[0])}
      />
    </div>
  );
}

/* ---------------- Helpers ---------------- */

function scoreFromVerdict(
  verdict: "excellent" | "good" | "fair" | "poor",
  roi: number,
): number {
  const base = { excellent: 88, good: 72, fair: 55, poor: 32 }[verdict];
  const bonus = Math.max(-12, Math.min(12, roi - 6));
  return Math.max(5, Math.min(99, Math.round(base + bonus)));
}

function verdictCopy(verdict: "excellent" | "good" | "fair" | "poor") {
  switch (verdict) {
    case "excellent":
      return {
        headline: "This looks like a strong investment.",
        body: "The numbers are clearly in your favour. Worth a closer look.",
        bg: "bg-success/10 border-success/30",
      };
    case "good":
      return {
        headline: "A solid, reasonable investment.",
        body: "It should generate steady returns. No red flags.",
        bg: "bg-primary/10 border-primary/30",
      };
    case "fair":
      return {
        headline: "It works, but the margin is thin.",
        body: "Try lowering the price or raising the rent to improve returns.",
        bg: "bg-warning/10 border-warning/30",
      };
    case "poor":
    default:
      return {
        headline: "These numbers don't quite add up.",
        body: "The costs outweigh the income. Adjust your inputs or keep looking.",
        bg: "bg-destructive/10 border-destructive/30",
      };
  }
}
