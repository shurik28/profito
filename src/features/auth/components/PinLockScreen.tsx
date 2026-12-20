import { useCallback, useState } from "react";

import { Button } from "@/components/ui/button";
import { PinPad } from "@/features/auth/components/PinPad";
import { verifyPin } from "@/features/auth/services/pin-lock";
import { useTranslation } from "@/shared/i18n";
import { supabase } from "@/shared/supabase/client";

/** Full-screen lock shown when the app is opened (or reopened after a while). */
export function PinLockScreen({ userId, onUnlock }: { userId: string; onUnlock: () => void }) {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }, []);

  const onComplete = useCallback(
    async (pin: string) => {
      setBusy(true);
      const result = await verifyPin(userId, pin);
      setBusy(false);
      if (result.status === "ok") {
        onUnlock();
        return;
      }
      if (result.status === "too_many") {
        await signOut();
        return;
      }
      setError(true);
      setMessage(
        result.status === "cooldown"
          ? t("pin.cooldown", { s: result.seconds })
          : t("pin.wrong", { left: result.attemptsLeft }),
      );
      setResetKey((k) => k + 1);
    },
    [userId, onUnlock, signOut, t],
  );

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-8 bg-background px-6">
      <div className="text-center">
        <h1 className="text-xl font-semibold tracking-tight">{t("pin.title")}</h1>
        <p
          className={`mt-1 text-sm ${error ? "text-destructive" : "text-muted-foreground"}`}
          role="status"
        >
          {message ?? t("pin.subtitle")}
        </p>
      </div>
      <PinPad onComplete={onComplete} disabled={busy} error={error} resetKey={resetKey} />
      <Button variant="ghost" size="sm" onClick={signOut}>
        {t("pin.forgot")}
      </Button>
    </div>
  );
}
