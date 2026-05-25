import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { TopBar } from "@/components/app/TopBar";
import { SectionCard } from "@/components/app/SectionCard";
import { KpiCard } from "@/components/app/KpiCard";
import { Money } from "@/components/app/Money";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { simulate, type CalculatorInputs } from "@/analytics/finance";
import { formatPercent } from "@/lib/format";

const defaults: CalculatorInputs = {
  purchasePrice: 250000,
  renovationCost: 15000,
  downPaymentPct: 25,
  interestRate: 6.5,
  termYears: 30,
  monthlyRent: 1800,
  monthlyExpenses: 350,
  appreciationPct: 3,
  inflationPct: 3,
  rentGrowthPct: 2,
  holdingYears: 10,
};

export const Route = createFileRoute("/_authenticated/calculator")({
  head: () => ({ meta: [{ title: "Calculator — Profito" }] }),
  component: CalculatorPage,
});

function CalculatorPage() {
  const [inputs, setInputs] = useState<CalculatorInputs>(defaults);
  const result = useMemo(() => simulate(inputs), [inputs]);

  const update = <K extends keyof CalculatorInputs>(key: K, value: number) =>
    setInputs((s) => ({ ...s, [key]: value }));

  const verdictColor =
    result.verdict === "excellent"
      ? "bg-success/10 text-success"
      : result.verdict === "good"
        ? "bg-primary/10 text-primary"
        : result.verdict === "fair"
          ? "bg-warning/10 text-warning"
          : "bg-destructive/10 text-destructive";

  return (
    <>
      <TopBar
        title="Investment Calculator"
        description="Model a purchase end-to-end."
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <SectionCard title="Inputs" description="Adjust any input — results update instantly.">
            <div className="space-y-5">
              <NumberRow
                label="Purchase price"
                value={inputs.purchasePrice}
                onChange={(v) => update("purchasePrice", v)}
              />
              <NumberRow
                label="Renovation cost"
                value={inputs.renovationCost}
                onChange={(v) => update("renovationCost", v)}
              />
              <SliderRow
                label="Down payment"
                value={inputs.downPaymentPct}
                min={0}
                max={100}
                step={1}
                suffix="%"
                onChange={(v) => update("downPaymentPct", v)}
              />
              <SliderRow
                label="Interest rate"
                value={inputs.interestRate}
                min={0}
                max={15}
                step={0.1}
                suffix="%"
                onChange={(v) => update("interestRate", v)}
              />
              <SliderRow
                label="Loan term"
                value={inputs.termYears}
                min={5}
                max={40}
                step={1}
                suffix=" yrs"
                onChange={(v) => update("termYears", v)}
              />
              <NumberRow
                label="Monthly rent"
                value={inputs.monthlyRent}
                onChange={(v) => update("monthlyRent", v)}
              />
              <NumberRow
                label="Monthly expenses"
                value={inputs.monthlyExpenses}
                onChange={(v) => update("monthlyExpenses", v)}
              />
              <SliderRow
                label="Appreciation"
                value={inputs.appreciationPct}
                min={-5}
                max={10}
                step={0.1}
                suffix="%/yr"
                onChange={(v) => update("appreciationPct", v)}
              />
              <SliderRow
                label="Rent growth"
                value={inputs.rentGrowthPct}
                min={0}
                max={10}
                step={0.1}
                suffix="%/yr"
                onChange={(v) => update("rentGrowthPct", v)}
              />
              <SliderRow
                label="Inflation"
                value={inputs.inflationPct}
                min={0}
                max={10}
                step={0.1}
                suffix="%/yr"
                onChange={(v) => update("inflationPct", v)}
              />
              <SliderRow
                label="Holding period"
                value={inputs.holdingYears}
                min={1}
                max={30}
                step={1}
                suffix=" yrs"
                onChange={(v) => update("holdingYears", v)}
              />
            </div>
          </SectionCard>

          <div className="space-y-4">
            <SectionCard title="Results">
              <div className="flex items-center justify-between">
                <Badge className={verdictColor} variant="secondary">
                  {result.verdict === "excellent" && "Excellent investment"}
                  {result.verdict === "good" && "Solid investment"}
                  {result.verdict === "fair" && "Marginal"}
                  {result.verdict === "poor" && "Below threshold"}
                </Badge>
                <div className="text-xs text-muted-foreground">
                  Total invested <Money value={result.totalInvested} />
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <KpiCard label="ROI" value={formatPercent(result.roi, 1)} />
                <KpiCard label="Cap rate" value={formatPercent(result.capRate, 1)} />
                <KpiCard
                  label="Payback"
                  value={
                    result.paybackYears
                      ? `${result.paybackYears.toFixed(1)} yrs`
                      : "—"
                  }
                />
                <KpiCard
                  label="Monthly cash flow"
                  value={<Money value={result.monthlyCashFlow} signed />}
                />
                <KpiCard
                  label="Annual cash flow"
                  value={<Money value={result.annualCashFlow} signed />}
                />
                <KpiCard
                  label="IRR (with sale)"
                  value={result.irr !== null ? formatPercent(result.irr, 1) : "—"}
                />
              </div>
            </SectionCard>

            <SectionCard
              title="Projected profitability"
              description={`Year-by-year over ${inputs.holdingYears} years.`}
              bodyClassName="p-0"
            >
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-card text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 text-left">Year</th>
                      <th className="px-4 py-2 text-right">Cash flow</th>
                      <th className="px-4 py-2 text-right">Cumulative</th>
                      <th className="px-4 py-2 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.yearly.map((y) => (
                      <tr key={y.year} className="border-t">
                        <td className="px-4 py-2">{y.year}</td>
                        <td className="px-4 py-2 text-right">
                          <Money value={y.cashFlow} signed />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <Money value={y.cumulativeCashFlow} signed />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <Money value={y.propertyValue} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        </div>
      </main>
    </>
  );
}

function NumberRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(n);
        }}
      />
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
