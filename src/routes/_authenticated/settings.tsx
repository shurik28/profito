import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { TopBar } from "@/components/app/TopBar";
import { SectionCard } from "@/components/app/SectionCard";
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
import { updateProfile } from "@/services/profile";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "@/hooks/use-theme";
import { seedDemoData, clearDemoData } from "@/services/demo";
import { Sparkles, Loader2 } from "lucide-react";
import { useTranslation, type Locale } from "@/i18n";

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

  const save = useMutation({
    mutationFn: () =>
      updateProfile({
        full_name: fullName || null,
        currency,
        locale: formLocale,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setGlobalLocale(formLocale as Locale);
      toast.success(t("settings.saved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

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

  const exportData = async () => {
    const [{ data: properties }, { data: expenses }, { data: income }] = await Promise.all([
      supabase.from("properties").select("*"),
      supabase.from("expenses").select("*"),
      supabase.from("income").select("*"),
    ]);
    const blob = new Blob([JSON.stringify({ properties, expenses, income }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `profito-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("settings.exported"));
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
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? t("settings.saving") : t("settings.save")}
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

        <SectionCard
          title={t("settings.demo")}
          description={t("settings.demoDesc")}
        >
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
                  <AlertDialogDescription>
                    {t("settings.clearConfirmDesc")}
                  </AlertDialogDescription>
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
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportData}>
              {t("settings.export")}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="text-destructive hover:text-destructive">
                  {t("settings.delete")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("settings.deleteConfirm")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("settings.deleteConfirmDesc")}
                  </AlertDialogDescription>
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
