import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { supabase } from "@/shared/supabase/client";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Reset password — Profito" }] }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = z.string().email().safeParse(email);
    if (!parsed.success) {
      toast.error(t("toast.invalidEmail"));
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(true);
  };

  return (
    <AuthLayout
      title={t("auth.resetPassword")}
      subtitle={t("auth.resetDesc")}
      footer={
        <Link to="/login" className="hover:text-foreground">
          &larr; {t("auth.backToSignIn")}
        </Link>
      }
    >
      {sent ? (
        <div className="rounded-xl border bg-card p-5 text-sm">
          <p className="font-medium">{t("auth.checkInbox")}</p>
          <p className="mt-1 text-muted-foreground">
            {t("auth.accountExistsPrefix")}{" "}
            <span className="font-medium text-foreground">{email}</span>
            {t("auth.accountExistsSuffix")}
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">{t("auth.email")}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t("common.sending") : t("auth.sendLink")}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
