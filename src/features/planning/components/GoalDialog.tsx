import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GOAL_KINDS, type Goal, type GoalKind } from "@/shared/contracts";
import { useFx } from "@/hooks/use-fx";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useTranslation } from "@/shared/i18n";
import { useGoalMutations } from "../hooks/use-goals";
import { useReminders, REMINDERS_KEY } from "@/features/notifications/hooks/use-reminders";
import { setGoalReminder } from "@/features/notifications/services/reminders";
import { useQueryClient } from "@tanstack/react-query";

const round = (n: number) => String(Math.round(n * 100) / 100);

/** A calm three-question form: what, how much, by when. Everything else is optional. */
export function GoalDialog({
  open,
  onOpenChange,
  goal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: Goal | null;
}) {
  const { t } = useTranslation();
  const { currency, convert } = useFx();
  const { currency: wanted } = useDisplayCurrency();
  const factor = convert(1) || 1; // display currency per 1 USD
  // Until the rate is known the form would mix up currencies, so it waits.
  const rateReady = currency === wanted;
  const { create, update } = useGoalMutations();
  const qc = useQueryClient();
  const { data: reminders } = useReminders();

  const [name, setName] = useState("");
  const [kind, setKind] = useState<GoalKind>("savings");
  const [target, setTarget] = useState("");
  const [date, setDate] = useState("");
  const [monthly, setMonthly] = useState("");
  const [notes, setNotes] = useState("");
  const [ret, setRet] = useState("0");
  const [showMore, setShowMore] = useState(false);
  // Day of the month for the monthly reminder ("" = no reminder).
  const [remindDay, setRemindDay] = useState("1");
  const remindTouched = useRef(false);

  useEffect(() => {
    if (!open) return;
    setName(goal?.name ?? "");
    setKind(goal?.kind ?? "savings");
    setTarget(goal ? round(goal.target_amount * factor) : "");
    setDate(goal?.target_date ?? "");
    setMonthly(goal ? round(goal.monthly_contribution * factor) : "");
    setNotes(goal?.notes ?? "");
    setRet(goal ? String(goal.expected_return_pct) : "0");
    setShowMore(false);
    remindTouched.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal, rateReady]);

  // The reminder day follows the saved reminder until the person changes it.
  useEffect(() => {
    if (!open || remindTouched.current) return;
    const existing = goal ? reminders?.find((r) => r.source === "goal" && r.source_id === goal.id) : null;
    setRemindDay(goal ? String(existing?.day_of_month ?? "") : "1");
  }, [open, goal, reminders]);

  const num = (s: string) => Number(s.replace(",", "."));
  const valid = name.trim().length > 0 && num(target) > 0 && Number.isFinite(num(monthly || "0")) && rateReady;
  const busy = create.isPending || update.isPending;

  async function save() {
    const input = {
      name: name.trim(),
      kind,
      target_amount: num(target) / factor,
      target_date: date || null,
      monthly_contribution: Math.max(0, num(monthly || "0")) / factor,
      notes: notes.trim() || null,
      expected_return_pct: Number.isFinite(num(ret)) ? num(ret) : 0,
    };
    try {
      let goalId = goal?.id;
      if (goal) await update.mutateAsync({ id: goal.id, input });
      else goalId = await create.mutateAsync(input);
      if (goalId) {
        const day = remindDay ? Number(remindDay) : null;
        await setGoalReminder(goalId, input.name, input.monthly_contribution > 0 ? day : null);
        await qc.invalidateQueries({ queryKey: REMINDERS_KEY });
      }
      toast.success(t("planning.goalSaved"));
      onOpenChange(false);
    } catch {
      toast.error(t("planning.error"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>{goal ? t("planning.edit") : t("planning.add")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("planning.name")}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("planning.namePh")}
              maxLength={80}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("planning.notes")}</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("planning.notesPh")}
              maxLength={500}
              rows={2}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("planning.kind")}</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as GoalKind)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GOAL_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(`planning.kind.${k}` as const)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>
              {t("planning.target")} ({currency})
            </Label>
            <Input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("planning.date")}</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>
              {t("planning.monthly")} ({currency})
            </Label>
            <Input inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
            <p className="text-xs text-muted-foreground">{t("planning.monthlyHint")}</p>
          </div>
          <div className="space-y-1.5">
            <Label>{t("planning.remindDay")}</Label>
            <Select value={remindDay || "off"} onValueChange={(v) => {
                remindTouched.current = true;
                setRemindDay(v === "off" ? "" : v);
              }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">{t("planning.remindOff")}</SelectItem>
                {Array.from({ length: 28 }, (_, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)}>
                    {t("planning.remindOn", { day: i + 1 })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <button
            type="button"
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => setShowMore((v) => !v)}
          >
            {t("planning.advanced")}
          </button>
          {showMore && (
            <div className="space-y-1.5">
              <Label>{t("planning.return")}</Label>
              <Input inputMode="decimal" value={ret} onChange={(e) => setRet(e.target.value)} />
              <p className="text-xs text-muted-foreground">{t("planning.returnHint")}</p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("planning.cancel")}
          </Button>
          <Button onClick={save} disabled={!valid || busy}>
            {t("planning.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
