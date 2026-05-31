import { useState } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useTranslation } from "@/i18n";

export function InlineSignup({
  onAuthenticated,
  title,
  description,
  redirectTo,
}: {
  onAuthenticated: () => void;
  title?: string;
  description?: string;
  redirectTo?: string;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const displayTitle = title || t("ob.inline.title");
  const displayDescription = description || t("ob.inline.desc");

  const onGoogle = async () => {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + (redirectTo ?? window.location.pathname),
    });
    if (result.error) {
      toast.error(result.error.message);
      setLoading(false);
      return;
    }
    if (result.redirected) return;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const schema = z.object({
      email: z.string().email(t("auth.invalidEmail")),
      password: z.string().min(8, t("auth.passwordMin")).max(72),
    });

    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + "/dashboard" },
      });
      setLoading(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(t("ob.inline.accountReady"));
      onAuthenticated();
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(t("ob.inline.welcomeBack"));
      onAuthenticated();
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShieldCheck className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{displayTitle}</h1>
        <p className="text-sm text-muted-foreground">{displayDescription}</p>
      </div>

      <div className="space-y-4 rounded-2xl border bg-card p-5">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={onGoogle}
          disabled={loading}
        >
          <svg viewBox="0 0 24 24" className="size-4">
            <path
              fill="#EA4335"
              d="M12 11v3.4h4.8c-.2 1.3-1.6 3.7-4.8 3.7-2.9 0-5.2-2.4-5.2-5.3S9.1 7.5 12 7.5c1.6 0 2.7.7 3.3 1.3l2.3-2.2C16.1 5.2 14.2 4.3 12 4.3 7.7 4.3 4.3 7.8 4.3 12s3.4 7.7 7.7 7.7c4.5 0 7.4-3.2 7.4-7.6 0-.5 0-.8-.1-1.1H12z"
            />
          </svg>
          {t("auth.continueWithGoogle")}
        </Button>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <Separator className="flex-1" /> {t("auth.or")}
          <Separator className="flex-1" />
        </div>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="signup-email">{t("auth.email")}</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("auth.emailPlaceholder")}
              className="h-12"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="signup-password">{t("auth.password")}</Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? t("auth.passwordPlaceholder") : "••••••••"}
              className="h-12"
            />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : mode === "signup" ? (
              t("ob.inline.saveProgress")
            ) : (
              t("ob.inline.signInContinue")
            )}
          </Button>
        </form>
        <p className="text-center text-xs text-muted-foreground">
          {mode === "signup" ? t("auth.haveAccount") : t("ob.inline.newToProfito")}{" "}
          <button
            type="button"
            className="font-medium text-foreground underline-offset-4 hover:underline"
            onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
          >
            {mode === "signup" ? t("ob.inline.signInInstead") : t("auth.createOne")}
          </button>
        </p>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        {t("ob.inline.privacyFooter")}
      </p>
    </div>
  );
}
