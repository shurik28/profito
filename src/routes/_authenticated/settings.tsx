import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import { TopBar } from "@/components/shared/TopBar";
import { SectionCard } from "@/components/shared/SectionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useProfile } from "@/hooks/use-profile";
import { updateProfile } from "@/features/settings/services/profile";
import { recalculatePortfolioCurrency } from "@/features/settings/services/conversion";
import { supabase } from "@/shared/supabase/client";
import { useTheme } from "@/hooks/use-theme";
import { seedDemoData, clearDemoData } from "@/features/dashboard/services/demo";
import { Sparkles, Loader2 } from "lucide-react";
import { useTranslation, type Locale } from "@/shared/i18n";

const CURRENCIES = ["USD", "EUR", "ISK"];
const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "uk", label: "Українська" },
];

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Profito" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: profile } = useProfile();
  const { theme, setTheme } = useTheme();
  const { t, setLocale: setGlobalLocale } = useTranslation();

  const [fullName, setFullName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [formLocale, setFormLocale] = useState("en");

  const handleLocaleChange = (val: string) => {
    const nextLocale = val as Locale;
    setFormLocale(nextLocale);
    setGlobalLocale(nextLocale);
  };
  const [emailNotif, setEmailNotif] = useState(true);
  const [productNotif, setProductNotif] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setCurrency(profile.currency ?? "USD");
    setFormLocale(profile.locale ?? "en");
  }, [profile]);

  const [pendingChange, setPendingChange] = useState<{ from: string; to: string } | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const saveMutation = useMutation({
    mutationFn: async (opts: { recalculate: boolean }) => {
      if (opts.recalculate && pendingChange) {
        setIsRecalculating(true);
        try {
          await recalculatePortfolioCurrency(pendingChange.from, pendingChange.to);
        } finally {
          setIsRecalculating(false);
        }
      }
      return updateProfile({
        full_name: fullName || null,
        currency,
        locale: formLocale,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setGlobalLocale(formLocale as Locale);
      toast.success(t("settings.saved"));
      setPendingChange(null);
      setIsDialogOpen(false);
    },
    onError: (e: Error) => {
      toast.error(e.message);
      setPendingChange(null);
      setIsDialogOpen(false);
    },
  });

  const handleSaveClick = () => {
    const isCurrencyChanged = profile && currency !== profile.currency;
    if (isCurrencyChanged) {
      setPendingChange({
        from: profile.currency ?? "USD",
        to: currency,
      });
      setIsDialogOpen(true);
    } else {
      saveMutation.mutate({ recalculate: false });
    }
  };

  const deleteAccount = useMutation({
    mutationFn: async () => {
      // GDPR-safe: sign user out; server-side deletion requires an admin endpoint.
      await supabase.auth.signOut();
    },
    onSuccess: () => {
      toast.success(t("settings.deleteSigned"));
      navigate({ to: "/" });
    },
  });

  const seedDemo = useMutation({
    mutationFn: seedDemoData,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success(t("settings.demoLoaded"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clearDemo = useMutation({
    mutationFn: clearDemoData,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success(t("settings.demoCleared"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [isImporting, setIsImporting] = useState(false);

  const exportData = async () => {
    const [
      { data: properties },
      { data: expenses },
      { data: income },
      { data: mortgages },
      { data: recurringExpenses },
    ] = await Promise.all([
      supabase.from("properties").select("*"),
      supabase.from("expenses").select("*"),
      supabase.from("income").select("*"),
      supabase.from("mortgages").select("*"),
      supabase.from("recurring_expenses").select("*"),
    ]);
    const blob = new Blob(
      [
        JSON.stringify(
          {
            properties,
            expenses,
            income,
            mortgages,
            recurring_expenses: recurringExpenses,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `profito-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("settings.exported"));
  };

  const importData = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
    const MAX_ROWS_PER_TABLE = 5000;

    if (file.size > MAX_BYTES) {
      toast.error(
        formLocale === "uk"
          ? "Файл занадто великий (максимум 5 МБ)"
          : "File is too large (max 5 MB)",
      );
      e.target.value = "";
      return;
    }

    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const backup = JSON.parse(text);

        const uuid = z.string().uuid();
        const numericNonNeg = z.coerce.number().finite().min(0).max(1e12);
        const dateStr = z.string().max(40);

        const propertySchema = z
          .object({
            id: uuid.optional(),
            name: z.string().min(1).max(200),
            address: z.string().max(500).nullish(),
            purchase_price: numericNonNeg.optional(),
            renovation_cost: numericNonNeg.optional(),
            current_value: numericNonNeg.nullish(),
            estimated_value: numericNonNeg.nullish(),
            estimated_monthly_rent: numericNonNeg.nullish(),
            notes: z.string().max(5000).nullish(),
          })
          .passthrough();

        const mortgageSchema = z
          .object({
            id: uuid.optional(),
            property_id: uuid,
            principal: numericNonNeg,
            interest_rate: z.coerce.number().min(0).max(100),
            term_months: z.coerce.number().int().min(0).max(1200),
            monthly_payment: numericNonNeg,
            start_date: dateStr.nullish(),
          })
          .passthrough();

        const incomeSchema = z
          .object({
            id: uuid.optional(),
            property_id: uuid,
            amount: numericNonNeg,
            received_on: dateStr,
            source: z.string().max(40).optional(),
            notes: z.string().max(2000).nullish(),
          })
          .passthrough();

        const expenseSchema = z
          .object({
            id: uuid.optional(),
            property_id: uuid.nullish(),
            amount: numericNonNeg,
            category: z.string().max(40),
            spent_on: dateStr,
            notes: z.string().max(2000).nullish(),
          })
          .passthrough();

        const recurringSchema = z
          .object({
            id: uuid.optional(),
            property_id: uuid.nullish(),
            amount: numericNonNeg,
            category: z.string().max(40),
            frequency: z.string().max(20),
            start_date: dateStr,
            notes: z.string().max(2000).nullish(),
          })
          .passthrough();

        const validateList = <T,>(list: unknown, schema: z.ZodType<T>, name: string): T[] => {
          if (!Array.isArray(list)) return [];
          if (list.length > MAX_ROWS_PER_TABLE) {
            throw new Error(`Too many ${name} (max ${MAX_ROWS_PER_TABLE})`);
          }
          return list.map((row, i) => {
            const r = schema.safeParse(row);
            if (!r.success) {
              throw new Error(
                `Invalid ${name} record at index ${i}: ${r.error.issues[0]?.message}`,
              );
            }
            return r.data;
          });
        };

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          toast.error(t("toast.userNotAuthenticated"));
          setIsImporting(false);
          return;
        }
        const userId = user.id;

        // 1. Properties — import first to establish owned property ID set
        const properties = validateList(backup.properties, propertySchema, "properties");
        if (properties.length > 0) {
          const mapped = properties.map((p) => ({ ...p, user_id: userId }));
          const { error } = await supabase.from("properties").upsert(mapped);
          if (error) throw error;
        }

        // Fetch this user's property IDs to enforce FK ownership on dependent records
        const { data: ownedProps, error: opErr } = await supabase
          .from("properties")
          .select("id")
          .eq("user_id", userId);
        if (opErr) throw opErr;
        const ownedIds = new Set((ownedProps ?? []).map((p) => p.id));

        const requireOwnedProperty = <T extends { property_id?: string | null }>(
          rows: T[],
          name: string,
        ): T[] =>
          rows.filter((r) => {
            if (!r.property_id) return name === "expenses" || name === "recurring_expenses";
            if (!ownedIds.has(r.property_id)) {
              throw new Error(`${name} references a property you don't own (${r.property_id})`);
            }
            return true;
          });

        // 2. Mortgages
        const mortgages = requireOwnedProperty(
          validateList(backup.mortgages, mortgageSchema, "mortgages"),
          "mortgages",
        );
        if (mortgages.length > 0) {
          const mapped = mortgages.map((m) => ({ ...m, user_id: userId }));
          const { error } = await supabase.from("mortgages").upsert(mapped);
          if (error) throw error;
        }

        // 3. Income
        const incomes = requireOwnedProperty(
          validateList(backup.income, incomeSchema, "income"),
          "income",
        );
        if (incomes.length > 0) {
          const mapped = incomes.map((i) => ({ ...i, user_id: userId }));
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { error } = await supabase.from("income").upsert(mapped as any);
          if (error) throw error;
        }

        // 4. Expenses
        const expenses = requireOwnedProperty(
          validateList(backup.expenses, expenseSchema, "expenses"),
          "expenses",
        );
        if (expenses.length > 0) {
          const mapped = expenses.map((ex) => ({ ...ex, user_id: userId }));
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { error } = await supabase.from("expenses").upsert(mapped as any);
          if (error) throw error;
        }

        // 5. Recurring Expenses
        const recExKey = backup.recurring_expenses ? "recurring_expenses" : "recurringExpenses";
        const recurring = requireOwnedProperty(
          validateList(backup[recExKey], recurringSchema, "recurring_expenses"),
          "recurring_expenses",
        );
        if (recurring.length > 0) {
          const mapped = recurring.map((r) => ({ ...r, user_id: userId }));
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { error } = await (supabase.from as any)("recurring_expenses").upsert(mapped);
          if (error) throw error;
        }

        qc.invalidateQueries();
        toast.success(
          formLocale === "uk" ? "Дані успішно імпортовано!" : "Data imported successfully!",
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        console.error("Import error:", err);
        toast.error((formLocale === "uk" ? "Помилка імпорту: " : "Import error: ") + err.message);
      } finally {
        setIsImporting(false);
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  return (
    <>
      <TopBar title={t("settings.title")} description={t("settings.desc")} />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <SectionCard title={t("settings.profile")} description={t("settings.profileDesc")}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">{t("settings.fullName")}</Label>
              <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
          </div>
        </SectionCard>

        <SectionCard title={t("settings.preferences")} description={t("settings.preferencesDesc")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("settings.currency")}</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("settings.language")}</Label>
              <Select value={formLocale} onValueChange={handleLocaleChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t("settings.theme")}</Label>
              <div className="flex gap-2">
                {(["light", "dark"] as const).map((tVal) => (
                  <Button
                    key={tVal}
                    variant={theme === tVal ? "default" : "outline"}
                    size="sm"
                    onClick={() => setTheme(tVal)}
                  >
                    {tVal === "light" ? t("settings.theme.light") : t("settings.theme.dark")}
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={handleSaveClick} disabled={saveMutation.isPending || isRecalculating}>
              {isRecalculating ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  {t("settings.currency.convert.loading")}
                </>
              ) : saveMutation.isPending ? (
                t("settings.saving")
              ) : (
                t("settings.save")
              )}
            </Button>
          </div>
        </SectionCard>

        <SectionCard title={t("settings.notif")} description={t("settings.notifDesc")}>
          <div className="space-y-3">
            <Row
              label={t("settings.notif.digest.t")}
              description={t("settings.notif.digest.d")}
              checked={emailNotif}
              onChange={setEmailNotif}
            />
            <Row
              label={t("settings.notif.product.t")}
              description={t("settings.notif.product.d")}
              checked={productNotif}
              onChange={setProductNotif}
            />
          </div>
        </SectionCard>

        <SectionCard title={t("settings.demo")} description={t("settings.demoDesc")}>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => seedDemo.mutate()} disabled={seedDemo.isPending}>
              {seedDemo.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {t("settings.demoLoad")}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" disabled={clearDemo.isPending}>
                  {clearDemo.isPending ? t("settings.demoClearing") : t("settings.demoClear")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("settings.clearConfirm")}</AlertDialogTitle>
                  <AlertDialogDescription>{t("settings.clearConfirmDesc")}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => clearDemo.mutate()}>
                    {t("settings.clearAll")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </SectionCard>

        <SectionCard title={t("settings.privacy")} description={t("settings.privacyDesc")}>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={exportData}>
              {t("settings.export")}
            </Button>
            <div className="relative">
              <input
                type="file"
                accept=".json"
                onChange={importData}
                disabled={isImporting}
                id="import-backup-file"
                className="sr-only"
              />
              <Button variant="outline" asChild disabled={isImporting}>
                <label htmlFor="import-backup-file" className="cursor-pointer flex items-center">
                  {isImporting ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      {formLocale === "uk" ? "Імпортування..." : "Importing..."}
                    </>
                  ) : formLocale === "uk" ? (
                    "Імпортувати дані (JSON)"
                  ) : (
                    "Import my data (JSON)"
                  )}
                </label>
              </Button>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="text-destructive hover:text-destructive">
                  {t("settings.delete")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("settings.deleteConfirm")}</AlertDialogTitle>
                  <AlertDialogDescription>{t("settings.deleteConfirmDesc")}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => deleteAccount.mutate()}>
                    {t("common.delete")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </SectionCard>
      </main>

      <AlertDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <AlertDialogContent className="rounded-2xl border-border/60 bg-card sm:max-w-[540px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-semibold text-foreground">
              {t("settings.currency.convert.title")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              {t("settings.currency.convert.desc", {
                from: pendingChange?.from ?? "",
                to: pendingChange?.to ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <AlertDialogCancel
              onClick={() => {
                if (profile) setCurrency(profile.currency ?? "USD");
                setPendingChange(null);
                setIsDialogOpen(false);
              }}
              className="rounded-xl border-border/40 hover:bg-secondary text-sm"
            >
              {t("common.cancel")}
            </AlertDialogCancel>
            <Button
              variant="outline"
              disabled={saveMutation.isPending || isRecalculating}
              onClick={() => saveMutation.mutate({ recalculate: false })}
              className="rounded-xl text-sm"
            >
              {t("settings.currency.convert.no")}
            </Button>
            <Button
              disabled={saveMutation.isPending || isRecalculating}
              onClick={() => saveMutation.mutate({ recalculate: true })}
              className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-sm"
            >
              {isRecalculating ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  {t("common.loading")}
                </>
              ) : (
                t("settings.currency.convert.yes")
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Row({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
      <div className="pr-3">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
