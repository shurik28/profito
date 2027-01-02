import { useEffect, useState } from "react";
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

  const [name, setName] = useState("");
  const [kind, setKind] = useState<GoalKind>("savings");
  const [target, setTarget] = useState("");
  const [date, setDate] = useState("");
  const [saved, setSaved] = useState("");
  const [monthly, setMonthly] = useState("");
  const [notes, setNotes] = useState("");
  const [ret, setRet] = useState("5");
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(goal?.name ?? "");
    setKind(goal?.kind ?? "savings");
    setTarget(goal ? round(goal.target_amount * factor) : "");
    setDate(goal?.target_date ?? "");
    setSaved(goal ? round(goal.current_amount * factor) : "");
    setMonthly(goal ? round(goal.monthly_contribution * factor) : "");
    setNotes(goal?.notes ?? "");
    setRet(goal ? String(goal.expected_return_pct) : "5");
    setShowMore(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal, rateReady]);

  const num = (s: string) => Number(s.replace(",", "."));
  const valid = name.trim().length > 0 && num(target) > 0 && Number.isFinite(num(monthly || "0")) &&
    Number.isFinite(num(saved || "0")) && rateReady;
  const busy = create.isPending || update.isPending;

  async function save() {
    const input = {
      name: name.trim(),
      kind,
      target_amount: num(target) / factor,
      target_date: date || null,
      current_amount: kind === "freedom" ? 0 : Math.max(0, num(saved || "0")) / factor,
      monthly_contribution: Math.max(0, num(monthly || "0")) / factor,
      notes: notes.trim() || null,
      expected_return_pct: Number.isFinite(num(ret)) ? num(ret) : 5,
    };
    try {
      if (goal) await update.mutateAsync({ id: goal.id, input });
      else await create.mutateAsync(input);
      toast.success(t("planning.savedOk"));
      onOpenChange(false);
    } catch {
      toast.error(t("planning.error"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-3xl">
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
          {kind !== "freedom" && (
            <div className="space-y-1.5">
              <Label>
                {t("planning.saved")} ({currency})
              </Label>
              <Input inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} />
              <p className="text-xs text-muted-foreground">{t("planning.savedHint")}</p>
            </div>
          )}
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
