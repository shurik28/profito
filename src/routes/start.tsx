/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  Coins,
  Target,
  Layers,
  Home,
  MapPin,
  Tag,
  Wallet,
  Receipt,
  Landmark,
  Gauge,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  TrendingUp,
  Lock,
  EyeOff,
  Building2,
  Trees,
  Briefcase,
  Boxes,
  Wrench,
  Flame,
  ShieldAlert,
  HousePlus,
  Users,
  HelpCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { InlineSignup } from "@/components/onboarding/InlineSignup";
import { EUROPEAN_COUNTRIES } from "@/services/countries";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { updateProfile } from "@/services/profile";
import { createProperty } from "@/services/properties";
import { createMortgage } from "@/services/mortgages";
import { createExpense, type ExpenseCategory } from "@/services/expenses";
import { createIncome } from "@/services/income";

export const Route = createFileRoute("/start")({
  head: () => ({
    meta: [
      { title: "Get started — Profito" },
      {
        name: "description",
        content:
          "Build your investment portfolio in a few calm questions. No account required to start.",
      },
    ],
  }),
  component: StartPage,
});

// ---------- types ----------
type Currency = "USD" | "EUR" | "ISK";
type Goal = "income" | "growth" | "payoff" | "overview" | "multi";
type PropertyType = "apartment" | "house" | "commercial" | "land" | "other";
type Financing = "mortgage" | "cash" | "mixed";
type Confidence = "exact" | "estimated" | "rough";

type ExpKey =
  | "utilities"
  | "repairs"
  | "taxes"
  | "insurance"
  | "hoa"
  | "mortgage"
  | "management"
  | "other";

type State = {
  currency: Currency;
  goal?: Goal;
  propertyType?: PropertyType;
  country: string;
  city: string;
  purchasePrice: number;
  rented: boolean;
  monthlyRent: number;
  expenses: Record<ExpKey, number>;
  financing?: Financing;
  mortgage: { monthlyPayment: number; interestRate: number; balance: number };
  confidence?: Confidence;
};

const initialState: State = {
  currency: "EUR",
  country: "",
  city: "",
  purchasePrice: 0,
  rented: true,
  monthlyRent: 0,
  expenses: {
    utilities: 0,
    repairs: 0,
    taxes: 0,
    insurance: 0,
    hoa: 0,
    mortgage: 0,
    management: 0,
    other: 0,
  },
  mortgage: { monthlyPayment: 0, interestRate: 0, balance: 0 },
};

// Step indices:
// 0 welcome + currency, 1 goal, 2 info, 3 propertyType, 4 location,
// 5 ACCOUNT (soft signup), 6 price, 7 rent, 8 expenses, 9 financing,
// 10 privacy, 11 analysis (loading + submit)
const ACCOUNT_STEP = 5;
const ANALYSIS_STEP = 11;
const TOTAL_STEPS = ANALYSIS_STEP; // last interactive step number for progress

const DRAFT_KEY = "profito.onboarding.draft";
const STEP_KEY = "profito.onboarding.step";

const expCategoryMap: Record<ExpKey, ExpenseCategory> = {
  utilities: "utilities",
  repairs: "repairs",
  taxes: "taxes",
  insurance: "insurance",
  hoa: "other",
  mortgage: "mortgage",
  management: "other",
  other: "other",
};

// ---------- shared UI ----------
function IconBadge({
  icon: Icon,
  tone = "primary",
}: {
  icon: any;
  tone?: "primary" | "emerald" | "amber";
}) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    emerald: "bg-emerald-500/10 text-emerald-500",
    amber: "bg-amber-500/10 text-amber-500",
  };
  return (
    <div className={cn("flex size-14 items-center justify-center rounded-2xl", tones[tone])}>
      <Icon className="size-7" />
    </div>
  );
}

function StepHeader({
  icon,
  eyebrow,
  title,
  description,
}: {
  icon: any;
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-4">
      <IconBadge icon={icon} />
      {eyebrow && (
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {eyebrow}
        </div>
      )}
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      {description && (
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</p>
      )}
    </div>
  );
}

function ChoiceCard({
  icon: Icon,
  label,
  hint,
  selected,
  onClick,
}: {
  icon?: any;
  label: string;
  hint?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/40 hover:bg-accent/40",
        selected && "border-primary bg-primary/5 ring-2 ring-primary/20",
      )}
    >
      {Icon && (
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon className="size-5" />
        </span>
      )}
      <span className="flex-1">
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      {selected && <Check className="size-4 text-primary" />}
    </button>
  );
}

function MoneyField({
  value,
  onChange,
  currency,
  placeholder = "0",
  suggestions,
}: {
  value: number;
  onChange: (v: number) => void;
  currency: Currency;
  placeholder?: string;
  suggestions?: number[];
}) {
  const symbol = currencySymbol(currency);
  return (
    <div className="space-y-3">
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-medium text-muted-foreground">
          {symbol}
        </span>
        <Input
          inputMode="decimal"
          type="number"
          min={0}
          value={value || ""}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          placeholder={placeholder}
          className="h-14 pl-10 text-xl font-semibold tabular-nums"
        />
      </div>
      {suggestions && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(s)}
              className="rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:bg-accent/40"
            >
              {symbol}
              {s.toLocaleString()}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function currencySymbol(c: Currency): string {
  return { USD: "$", EUR: "€", ISK: "kr" }[c];
}

// ---------- page ----------
function StartPage() {
  const [step, setStep] = useState(0);
  const [state, setState] = useState<State>(initialState);
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();

  // hydrate from sessionStorage
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) setState({ ...initialState, ...JSON.parse(raw) });
      const s = sessionStorage.getItem(STEP_KEY);
      if (s) setStep(Math.min(parseInt(s, 10) || 0, ANALYSIS_STEP));
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  // persist
  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(state));
      sessionStorage.setItem(STEP_KEY, String(step));
    } catch {
      // ignore
    }
  }, [state, step, hydrated]);

  // session check + listen
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setHasSession(!!data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setHasSession(!!session);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const submit = useMutation({
    mutationFn: async () => {
      await updateProfile({ currency: state.currency }).catch(() => null);
      const name = state.city
        ? `${capitalize(state.propertyType ?? "Property")} in ${state.city}`
        : `${capitalize(state.propertyType ?? "Property")}`;
      const address = [state.city, state.country].filter(Boolean).join(", ");
      const property = await createProperty({
        name,
        address: address || null,
        purchase_price: state.purchasePrice || 0,
        renovation_cost: 0,
        metadata: {
          onboarding: {
            goal: state.goal,
            propertyType: state.propertyType,
            financing: state.financing,
            confidence: state.confidence,
          },
        },
      } as any);

      if (state.financing && state.financing !== "cash" && state.mortgage.balance > 0) {
        await createMortgage({
          property_id: property.id,
          principal: state.mortgage.balance,
          interest_rate: state.mortgage.interestRate,
          monthly_payment: state.mortgage.monthlyPayment,
          term_months: 0,
        }).catch(() => null);
      }

      for (const [key, amount] of Object.entries(state.expenses)) {
        if (!amount) continue;
        await createExpense({
          property_id: property.id,
          category: expCategoryMap[key as ExpKey],
          amount,
          recurring: true,
          frequency: "monthly",
          notes:
            key === "hoa"
              ? "HOA / Building fees"
              : key === "management"
                ? "Property management"
                : null,
          spent_on: new Date().toISOString().slice(0, 10),
        }).catch(() => null);
      }

      if (state.rented && state.monthlyRent > 0) {
        await createIncome({
          property_id: property.id,
          amount: state.monthlyRent,
          source: "rent",
          received_on: new Date().toISOString().slice(0, 10),
        }).catch(() => null);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries();
      try {
        sessionStorage.removeItem(DRAFT_KEY);
        sessionStorage.removeItem(STEP_KEY);
      } catch {
        // ignore
      }
      toast.success("Your portfolio is ready");
      navigate({ to: "/dashboard" });
    },
    onError: (e: Error) => toast.error("Could not finish setup", { description: e.message }),
  });

  // Skip account step if already signed in
  const effectiveStep = step === ACCOUNT_STEP && hasSession ? ACCOUNT_STEP + 1 : step;

  const next = () => {
    setStep((s) => {
      let n = Math.min(s + 1, ANALYSIS_STEP);
      // if we land on account step but already signed in, skip
      if (n === ACCOUNT_STEP && hasSession) n = ACCOUNT_STEP + 1;
      return n;
    });
  };
  const back = () =>
    setStep((s) => {
      let n = Math.max(s - 1, 0);
      if (n === ACCOUNT_STEP && hasSession) n = ACCOUNT_STEP - 1;
      return n;
    });

  // Analysis: requires session. If somehow no session, kick back to account step.
  useEffect(() => {
    if (step !== ANALYSIS_STEP) return;
    if (hasSession === null) return; // wait
    if (!hasSession) {
      setStep(ACCOUNT_STEP);
      toast.message("Create your account to save your analysis");
      return;
    }
    const t = setTimeout(() => submit.mutate(), 3200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- submit object changes identity on every render; we only want to trigger on step/session changes
  }, [step, hasSession]);

  const canNext = useMemo(() => stepIsValid(effectiveStep, state), [effectiveStep, state]);
  const progress = Math.min(100, ((effectiveStep + 1) / (ANALYSIS_STEP + 1)) * 100);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-6 animate-spin rounded-full border-2 border-muted border-t-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/30">
      {effectiveStep !== ANALYSIS_STEP && (
        <div className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
          <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3 sm:px-6">
            {effectiveStep > 0 && (
              <Button variant="ghost" size="icon" onClick={back} aria-label="Back">
                <ArrowLeft className="size-4" />
              </Button>
            )}
            <div className="flex-1">
              <Progress value={progress} className="h-1.5" />
            </div>
            <span className="text-xs tabular-nums text-muted-foreground">
              {Math.min(effectiveStep + 1, ANALYSIS_STEP)} / {ANALYSIS_STEP}
            </span>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6 sm:py-12">
        <div key={effectiveStep} className="animate-fade-in space-y-8">
          {renderStep({ step: effectiveStep, state, setState, onAuthenticated: next })}
        </div>

        {effectiveStep !== ANALYSIS_STEP && effectiveStep !== ACCOUNT_STEP && (
          <div className="sticky bottom-0 mt-10 -mx-4 border-t bg-background/90 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-6">
            <Button size="lg" className="w-full" disabled={!canNext} onClick={next}>
              {effectiveStep === ANALYSIS_STEP - 1 ? "See my analysis" : "Continue"}
              <ArrowRight className="ml-1 size-4" />
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function stepIsValid(step: number, s: State): boolean {
  switch (step) {
    case 0:
      return !!s.currency;
    case 1:
      return !!s.goal;
    case 2:
      return true;
    case 3:
      return !!s.propertyType;
    case 4:
      return !!s.country && !!s.city;
    case 5:
      return true; // account step
    case 6:
      return s.purchasePrice > 0;
    case 7:
      return !s.rented || s.monthlyRent >= 0;
    case 8:
      return true;
    case 9:
      return !!s.financing;
    case 10:
      return true; // privacy
    default:
      return true;
  }
}

function renderStep(p: {
  step: number;
  state: State;
  setState: React.Dispatch<React.SetStateAction<State>>;
  onAuthenticated: () => void;
}) {
  const { step, state, setState, onAuthenticated } = p;
  const set = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));

  switch (step) {
    case 0:
      return <StepWelcome state={state} set={set} />;
    case 1:
      return (
        <>
          <StepHeader
            icon={Target}
            title="What would you like to focus on?"
            description="We'll personalize your insights around this goal."
          />
          <div className="grid gap-2">
            {(
              [
                {
                  v: "income",
                  l: "Monthly income",
                  h: "Maximize cash you keep each month",
                  i: Coins,
                },
                { v: "growth", l: "Long-term growth", h: "Build wealth over years", i: TrendingUp },
                { v: "payoff", l: "Mortgage payoff", h: "Pay down debt faster", i: Landmark },
                {
                  v: "overview",
                  l: "Portfolio overview",
                  h: "Just keep an eye on things",
                  i: Gauge,
                },
                { v: "multi", l: "Multiple goals", h: "A balanced approach", i: Layers },
              ] as { v: Goal; l: string; h: string; i: any }[]
            ).map((o) => (
              <ChoiceCard
                key={o.v}
                icon={o.i}
                label={o.l}
                hint={o.h}
                selected={state.goal === o.v}
                onClick={() => set({ goal: o.v })}
              />
            ))}
          </div>
        </>
      );
    case 2:
      return (
        <>
          <StepHeader
            icon={Layers}
            title="You'll be able to add more properties anytime."
            description="Start with one — your portfolio grows with you."
          />
          <div className="rounded-2xl border bg-card p-5">
            <div className="flex items-start gap-3">
              <HousePlus className="size-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Built for multi-property portfolios</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Advanced multi-property tracking and benchmarking are available on higher plans.
                  For now, let's set up your first one.
                </p>
              </div>
            </div>
          </div>
        </>
      );
    case 3:
      return (
        <>
          <StepHeader icon={Home} title="What type of property is this?" />
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                { v: "apartment", l: "Apartment", i: Building2 },
                { v: "house", l: "House", i: Home },
                { v: "commercial", l: "Commercial", i: Briefcase },
                { v: "land", l: "Land", i: Trees },
                { v: "other", l: "Other", i: Boxes },
              ] as { v: PropertyType; l: string; i: any }[]
            ).map((o) => (
              <ChoiceCard
                key={o.v}
                icon={o.i}
                label={o.l}
                selected={state.propertyType === o.v}
                onClick={() => set({ propertyType: o.v })}
              />
            ))}
          </div>
        </>
      );
    case 4:
      return <LocationStep state={state} setState={setState} />;
    case ACCOUNT_STEP:
      return <InlineSignup onAuthenticated={onAuthenticated} redirectTo="/start" />;
    case 6:
      return (
        <>
          <StepHeader
            icon={Tag}
            title="What did you pay for the property?"
            description="An approximate value is perfectly fine."
          />
          <MoneyField
            value={state.purchasePrice}
            onChange={(v) => set({ purchasePrice: v })}
            currency={state.currency}
            suggestions={[150000, 250000, 400000, 600000]}
          />
        </>
      );
    case 7:
      return (
        <>
          <StepHeader icon={Coins} title="How much rent does this property generate monthly?" />
          <div className="space-y-4">
            <MoneyField
              value={state.monthlyRent}
              onChange={(v) => set({ monthlyRent: v, rented: true })}
              currency={state.currency}
              suggestions={[800, 1500, 2500, 3500]}
            />
            <ChoiceCard
              label="This property is not rented yet"
              selected={!state.rented}
              onClick={() => set({ rented: !state.rented, monthlyRent: 0 })}
            />
          </div>
        </>
      );
    case 8:
      return <ExpensesStep state={state} setState={setState} />;
    case 9:
      return (
        <>
          <StepHeader icon={Landmark} title="How was this property financed?" />
          <div className="grid gap-2">
            {(
              [
                { v: "mortgage", l: "Mortgage / loan", i: Landmark },
                { v: "cash", l: "Purchased with personal savings", i: Wallet },
                { v: "mixed", l: "Combination of both", i: Layers },
              ] as { v: Financing; l: string; i: any }[]
            ).map((o) => (
              <ChoiceCard
                key={o.v}
                icon={o.i}
                label={o.l}
                selected={state.financing === o.v}
                onClick={() => set({ financing: o.v })}
              />
            ))}
            {state.financing && state.financing !== "cash" && (
              <div className="mt-4 space-y-4 rounded-2xl border bg-card p-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Mortgage details (optional)
                </p>
                <div className="grid gap-3">
                  <div>
                    <Label className="text-xs">Monthly payment</Label>
                    <MoneyField
                      value={state.mortgage.monthlyPayment}
                      onChange={(v) => set({ mortgage: { ...state.mortgage, monthlyPayment: v } })}
                      currency={state.currency}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Interest rate (%)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min={0}
                        value={state.mortgage.interestRate || ""}
                        onChange={(e) =>
                          set({
                            mortgage: {
                              ...state.mortgage,
                              interestRate: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="h-12"
                        placeholder="e.g. 4.5"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Remaining balance</Label>
                      <Input
                        type="number"
                        min={0}
                        value={state.mortgage.balance || ""}
                        onChange={(e) =>
                          set({
                            mortgage: {
                              ...state.mortgage,
                              balance: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="h-12"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      );
    case 10:
      return (
        <>
          <StepHeader
            icon={ShieldCheck}
            title="One more thing — your privacy."
            description="Your financial data is encrypted, private, and visible only to you."
          />
          <ul className="grid gap-2 sm:grid-cols-3">
            {[
              { i: Lock, t: "Encrypted" },
              { i: EyeOff, t: "Private" },
              { i: ShieldCheck, t: "Yours" },
            ].map((f) => (
              <li key={f.t} className="rounded-xl border bg-card p-4 text-center">
                <f.i className="mx-auto size-5 text-primary" />
                <div className="mt-2 text-xs font-medium">{f.t}</div>
              </li>
            ))}
          </ul>
        </>
      );
    case ANALYSIS_STEP:
      return <AnalysisLoading />;
    default:
      return null;
  }
}

function currencyName(c: Currency): string {
  return {
    USD: "US Dollar",
    EUR: "Euro",
    ISK: "Icelandic Króna",
  }[c];
}

function LocationStep({
  state,
  setState,
}: {
  state: State;
  setState: React.Dispatch<React.SetStateAction<State>>;
}) {
  const [isCustomCountry, setIsCustomCountry] = useState(() => {
    if (!state.country) return false;
    return !EUROPEAN_COUNTRIES.some((c) => c.name.toLowerCase() === state.country.toLowerCase());
  });

  const [isCustomCity, setIsCustomCity] = useState(() => {
    if (!state.city) return false;
    if (!state.country) return true;
    const match = EUROPEAN_COUNTRIES.find(
      (c) => c.name.toLowerCase() === state.country.toLowerCase(),
    );
    if (!match) return true;
    return !match.cities.some((cit) => cit.toLowerCase() === state.city.toLowerCase());
  });

  const selectedCountryObj = useMemo(() => {
    return EUROPEAN_COUNTRIES.find((c) => c.name.toLowerCase() === state.country.toLowerCase());
  }, [state.country]);

  const setCountry = (c: string) => {
    setState((s) => ({ ...s, country: c }));
  };

  const setCity = (c: string) => {
    setState((s) => ({ ...s, city: c }));
  };

  return (
    <>
      <StepHeader
        icon={MapPin}
        title="Where is the property located?"
        description="Providing the property location helps personalize your analytics and projections."
      />
      <div className="space-y-4">
        {/* Country Selector */}
        <div className="space-y-2">
          <Label htmlFor="country" className="text-sm font-medium flex items-center gap-1">
            <span>Country</span>
            <span className="text-destructive">*</span>
          </Label>
          {isCustomCountry ? (
            <div className="flex gap-2 animate-fade-in">
              <Input
                id="country"
                value={state.country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Enter country"
                className="h-12 rounded-xl"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsCustomCountry(false);
                  setCountry("");
                }}
                className="text-xs shrink-0 px-3 h-12 rounded-xl"
              >
                Choose list
              </Button>
            </div>
          ) : (
            <Select
              value={state.country || "none"}
              onValueChange={(val) => {
                if (val === "custom") {
                  setIsCustomCountry(true);
                  setCountry("");
                  setIsCustomCity(true);
                  setCity("");
                } else {
                  setCountry(val === "none" ? "" : val);
                  setIsCustomCountry(false);
                  setCity("");
                  setIsCustomCity(false);
                }
              }}
            >
              <SelectTrigger id="country" className="rounded-xl h-12">
                <SelectValue placeholder="Select country..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="none">Select country...</SelectItem>
                {EUROPEAN_COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.name}>
                    {c.name}
                  </SelectItem>
                ))}
                <SelectItem value="custom" className="text-primary font-medium">
                  Other (type manually)...
                </SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        {/* City Selector */}
        <div className="space-y-2">
          <Label htmlFor="city" className="text-sm font-medium flex items-center gap-1">
            <span>City</span>
            <span className="text-destructive">*</span>
          </Label>
          {isCustomCity || !selectedCountryObj ? (
            <div className="flex gap-2 animate-fade-in">
              <Input
                id="city"
                value={state.city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Enter city"
                className="h-12 rounded-xl"
              />
              {!isCustomCountry && selectedCountryObj && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsCustomCity(false);
                    setCity("");
                  }}
                  className="text-xs shrink-0 px-3 h-12 rounded-xl"
                >
                  Choose list
                </Button>
              )}
            </div>
          ) : (
            <Select
              value={state.city || "none"}
              onValueChange={(val) => {
                if (val === "custom") {
                  setIsCustomCity(true);
                  setCity("");
                } else {
                  setCity(val === "none" ? "" : val);
                  setIsCustomCity(false);
                }
              }}
            >
              <SelectTrigger id="city" className="rounded-xl h-12">
                <SelectValue placeholder="Select city..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="none">Select city...</SelectItem>
                {selectedCountryObj.cities.map((cit) => (
                  <SelectItem key={cit} value={cit}>
                    {cit}
                  </SelectItem>
                ))}
                <SelectItem value="custom" className="text-primary font-medium">
                  Other (type manually)...
                </SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        {/* AI Notice Card */}
        <div className="rounded-2xl border bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5 border-primary/10">
          <div className="flex items-start gap-3">
            <Sparkles className="size-5 shrink-0 text-primary animate-pulse" />
            <div>
              <p className="text-xs font-semibold text-foreground uppercase tracking-wider">
                Why is location required?
              </p>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                Specifying the property location helps accurately calculate projections, including
                local inflation indicators and the average market value of your property using
                intuitive AI analysis.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function StepWelcome({ state, set }: { state: State; set: (patch: Partial<State>) => void }) {
  const currencies: Currency[] = ["EUR", "USD", "ISK"];

  return (
    <div className="space-y-8">
      <div className="flex gap-2">
        <IconBadge icon={ShieldCheck} tone="primary" />
        <IconBadge icon={TrendingUp} tone="emerald" />
      </div>
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Understand your property investments — without spreadsheets.
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Answer a few simple questions and we'll build your portfolio insights. No account needed
          to start.
        </p>
      </div>

      <div className="space-y-3.5 pt-2">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Which currency do you mainly use?
        </Label>
        <div className="grid grid-cols-3 gap-3">
          {currencies.map((c) => {
            const selected = state.currency === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => set({ currency: c })}
                className={cn(
                  "group relative flex flex-col items-center justify-center rounded-2xl border bg-card p-4 text-center transition-all hover:border-primary/40 hover:bg-accent/40",
                  selected && "border-primary bg-primary/5 ring-2 ring-primary/20",
                )}
              >
                <span className="text-lg font-bold tracking-tight text-foreground">{c}</span>
                <span className="mt-1 block text-[10px] leading-tight text-muted-foreground group-hover:text-foreground font-medium truncate max-w-full">
                  {currencyName(c)}
                </span>
                {selected && (
                  <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                    <Check className="size-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="size-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-medium">Your data stays yours</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Encrypted, private, and visible only to you.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const expenseFields: { key: ExpKey; label: string; icon: any; hint?: string }[] = [
  { key: "utilities", label: "Utilities", icon: Flame, hint: "Electricity, water, internet" },
  { key: "repairs", label: "Repairs & maintenance", icon: Wrench },
  { key: "taxes", label: "Property taxes", icon: Receipt },
  { key: "insurance", label: "Insurance", icon: ShieldAlert },
  { key: "hoa", label: "HOA / building fees", icon: Building2 },
  { key: "mortgage", label: "Mortgage payment", icon: Landmark },
  { key: "management", label: "Property management", icon: Users },
  { key: "other", label: "Other", icon: HelpCircle },
];

function ExpensesStep({
  state,
  setState,
}: {
  state: State;
  setState: React.Dispatch<React.SetStateAction<State>>;
}) {
  const setExp = (k: ExpKey, v: number) =>
    setState((s) => ({ ...s, expenses: { ...s.expenses, [k]: v } }));
  const symbol = currencySymbol(state.currency);
  return (
    <>
      <StepHeader
        icon={Wallet}
        title="What are your average monthly property expenses?"
        description="All fields are optional. Estimated values are fine — Profito will refine your analytics later."
      />
      <div className="grid gap-2">
        {expenseFields.map((f) => (
          <div key={f.key} className="flex items-center gap-3 rounded-xl border bg-card p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <f.icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{f.label}</div>
              {f.hint && <div className="text-xs text-muted-foreground">{f.hint}</div>}
            </div>
            <div className="relative w-32">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                {symbol}
              </span>
              <Input
                type="number"
                min={0}
                inputMode="decimal"
                value={state.expenses[f.key] || ""}
                onChange={(e) => setExp(f.key, Number(e.target.value) || 0)}
                placeholder="0"
                className="h-11 pl-7 text-right tabular-nums"
              />
            </div>
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Not sure? Estimate now — you can refine these later.
      </p>
    </>
  );
}

const loadingMessages = [
  "Analyzing your investment data…",
  "Building your portfolio insights…",
  "Calculating long-term performance…",
  "Preparing your custom dashboard…",
];

function AnalysisLoading() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % loadingMessages.length), 1200);
    return () => clearInterval(t);
  }, []);

  const bars = [40, 65, 50, 80, 55, 90, 70];

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center space-y-10 px-4 text-center">
      <div className="relative">
        <div className="absolute inset-0 animate-pulse rounded-full bg-primary/20 blur-2xl" />
        <div className="relative flex size-24 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-emerald-500/20">
          <Sparkles className="size-10 animate-pulse text-primary" />
        </div>
      </div>

      <div className="flex h-24 items-end justify-center gap-2">
        {bars.map((h, i) => (
          <div
            key={i}
            className="w-3 rounded-full bg-gradient-to-t from-primary/30 to-primary animate-pulse"
            style={{
              height: `${h}%`,
              animationDelay: `${i * 120}ms`,
              animationDuration: "1.4s",
            }}
          />
        ))}
      </div>

      <div className="space-y-4 max-w-md">
        <h2 key={idx} className="animate-fade-in text-xl font-bold tracking-tight text-foreground">
          {loadingMessages[idx]}
        </h2>
        <div className="space-y-1.5 text-sm text-muted-foreground leading-relaxed">
          <p>Your analytics are based on estimated property data.</p>
          <p className="font-semibold text-primary">
            More accurate information helps Profito generate better recommendations.
          </p>
        </div>
      </div>
    </div>
  );
}
