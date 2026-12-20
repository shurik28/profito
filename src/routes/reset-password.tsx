import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { checkNewPassword } from "@/features/auth/services/password-check";
import { supabase } from "@/shared/supabase/client";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Set new password — Profito" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const problem = await checkNewPassword(password);
    if (problem) {
      setLoading(false);
      toast.error(t(problem === "short" ? "toast.passwordMinLength" : "toast.passwordLeaked"));
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("toast.passwordUpdated"));
    navigate({ to: "/dashboard" });
  };

  return (
    <AuthLayout title={t("auth.setNewPassword")} subtitle={t("auth.setNewPasswordDesc")}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("auth.newPassword")}</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="••••••••"
          />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? t("common.updating") : t("auth.updatePassword")}
        </Button>
      </form>
    </AuthLayout>
  );
}
