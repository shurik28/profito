import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { LockKeyhole } from "lucide-react";

import { SectionCard } from "@/components/shared/SectionCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PinPad } from "@/features/auth/components/PinPad";
import { clearPin, hasPin, setPin, verifyPin } from "@/features/auth/services/pin-lock";
import { useTranslation } from "@/shared/i18n";
import { supabase } from "@/shared/supabase/client";

type Step = "current" | "new" | "confirm";
type Goal = "set" | "change" | "remove";

/** Settings card: turn the 4-digit app lock on, change it or turn it off. */
export function PinLockCard() {
  const { t } = useTranslation();
  const [userId, setUserId] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [step, setStep] = useState<Step>("new");
  const [firstPin, setFirstPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id ?? null;
      setUserId(id);
      setEnabled(id ? hasPin(id) : false);
    });
  }, []);

  const start = (next: Goal) => {
    setGoal(next);
    setStep(next === "set" ? "new" : "current");
    setFirstPin("");
    setMessage(null);
    setResetKey((k) => k + 1);
  };

  const close = () => setGoal(null);

  const onComplete = useCallback(
    async (pin: string) => {
      if (!userId || !goal) return;
      if (step === "current") {
        const result = await verifyPin(userId, pin);
        if (result.status === "too_many") {
          await supabase.auth.signOut();
          window.location.href = "/login";
          return;
        }
        if (result.status !== "ok") {
          setMessage(
            result.status === "cooldown"
              ? t("pin.cooldown", { s: result.seconds })
              : t("pin.wrong", { left: result.attemptsLeft }),
          );
          setResetKey((k) => k + 1);
          return;
        }
        if (goal === "remove") {
          clearPin(userId);
          setEnabled(false);
          toast.success(t("settings.pin.removed"));
          close();
          return;
        }
        setStep("new");
        setMessage(null);
        setResetKey((k) => k + 1);
        return;
      }
      if (step === "new") {
        setFirstPin(pin);
        setStep("confirm");
        setMessage(null);
        setResetKey((k) => k + 1);
        return;
      }
      if (pin !== firstPin) {
        setMessage(t("settings.pin.mismatch"));
        setStep("new");
        setFirstPin("");
        setResetKey((k) => k + 1);
        return;
      }
      await setPin(userId, pin);
      setEnabled(true);
      toast.success(t("settings.pin.saved"));
      close();
    },
    [userId, goal, step, firstPin, t],
  );

  const prompt =
    step === "current"
      ? t("settings.pin.enterCurrent")
      : step === "new"
        ? t("settings.pin.choose")
        : t("settings.pin.repeat");

  return (
    <SectionCard title={t("settings.pin.title")} description={t("settings.pin.desc")}>
      <div className="flex flex-wrap items-center gap-3">
        <LockKeyhole className="size-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">
          {enabled ? t("settings.pin.on") : t("settings.pin.off")}
        </span>
        <div className="ml-auto flex gap-2">
          {enabled ? (
            <>
              <Button variant="outline" onClick={() => start("change")}>
                {t("settings.pin.change")}
              </Button>
              <Button variant="ghost" onClick={() => start("remove")}>
                {t("settings.pin.turnOff")}
              </Button>
            </>
          ) : (
            <Button onClick={() => start("set")} disabled={!userId}>
              {t("settings.pin.turnOn")}
            </Button>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t("settings.pin.note")}</p>

      <Dialog open={goal !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{prompt}</DialogTitle>
            <DialogDescription className={message ? "text-destructive" : undefined}>
              {message ?? t("settings.pin.hint")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-4">
            <PinPad onComplete={onComplete} resetKey={resetKey} error={!!message} />
          </div>
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
