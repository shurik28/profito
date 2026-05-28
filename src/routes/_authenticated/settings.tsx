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

const CURRENCIES = ["USD", "EUR", "GBP", "UAH", "PLN", "CHF", "CAD", "AUD"];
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

  const [fullName, setFullName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [locale, setLocale] = useState("en");
  const [emailNotif, setEmailNotif] = useState(true);
  const [productNotif, setProductNotif] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setCurrency(profile.currency ?? "USD");
    setLocale(profile.locale ?? "en");
  }, [profile]);

  const save = useMutation({
    mutationFn: () =>
      updateProfile({
        full_name: fullName || null,
        currency,
        locale,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Preferences saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteAccount = useMutation({
    mutationFn: async () => {
      // GDPR-safe: sign user out; server-side deletion requires an admin endpoint.
      await supabase.auth.signOut();
    },
    onSuccess: () => {
      toast.success("Signed out. Contact support to permanently delete your data.");
      navigate({ to: "/" });
    },
  });

  const seedDemo = useMutation({
    mutationFn: seedDemoData,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Demo portfolio loaded");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clearDemo = useMutation({
    mutationFn: clearDemoData,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("All portfolio data cleared");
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
    toast.success("Export downloaded");
  };

  return (
    <>
      <TopBar title="Settings" description="Manage your account and preferences." />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <SectionCard title="Profile" description="How you appear inside Profito.">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Preferences" description="Localisation, currency and theme.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Currency</Label>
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
              <Label>Language</Label>
              <Select value={locale} onValueChange={setLocale}>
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
              <Label>Theme</Label>
              <div className="flex gap-2">
                {(["light", "dark"] as const).map((t) => (
                  <Button
                    key={t}
                    variant={theme === t ? "default" : "outline"}
                    size="sm"
                    onClick={() => setTheme(t)}
                  >
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </SectionCard>

        <SectionCard title="Notifications" description="Choose what you want to hear about.">
          <div className="space-y-3">
            <Row
              label="Monthly performance digest"
              description="A quiet summary of cash flow, ROI and occupancy."
              checked={emailNotif}
              onChange={setEmailNotif}
            />
            <Row
              label="Product updates"
              description="Occasional emails about new features."
              checked={productNotif}
              onChange={setProductNotif}
            />
          </div>
        </SectionCard>

        <SectionCard
          title="Demo portfolio"
          description="Load realistic sample data to explore Profito, or clear everything to start fresh."
        >
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => seedDemo.mutate()} disabled={seedDemo.isPending}>
              {seedDemo.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              Load demo portfolio
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" disabled={clearDemo.isPending}>
                  {clearDemo.isPending ? "Clearing…" : "Clear all data"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear all portfolio data?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This removes every property, mortgage, income and expense entry on your account.
                    This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => clearDemo.mutate()}>
                    Clear everything
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </SectionCard>

        <SectionCard title="Data & privacy" description="Export or delete your data anytime.">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportData}>
              Export my data (JSON)
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="text-destructive hover:text-destructive">
                  Delete account
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You will be signed out immediately. Permanent data removal is handled by support
                    and may take up to 30 days.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => deleteAccount.mutate()}>
                    Delete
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
