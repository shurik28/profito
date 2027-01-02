import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Goal } from "@/shared/contracts";
import { useFx } from "@/hooks/use-fx";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useTranslation } from "@/shared/i18n";
import { useGoalMutations } from "../hooks/use-goals";

const today = () => new Date().toISOString().slice(0, 10);

/** Records money set aside for one specific goal, in the currency chosen in settings. */
export function ContributionDialog({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const { t } = useTranslation();
  const { currency, convert } = useFx();
  const { currency: wanted } = useDisplayCurrency();
  const factor = convert(1) || 1;
  const rateReady = currency === wanted;
  const { contribute } = useGoalMutations();

  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");

  useEffect(() => {
    if (goal) {
      setAmount("");
      setDate(today());
      setNote("");
    }
  }, [goal]);

  const value = Number(amount.replace(",", "."));
  const valid = goal !== null && value > 0 && rateReady;

  async function save() {
    if (!goal) return;
    try {
      await contribute.mutateAsync({
        goal_id: goal.id,
        amount: value / factor,
        made_on: date || undefined,
        note: note.trim() || null,
      });
      toast.success(t("planning.contributed"));
      onClose();
    } catch {
      toast.error(t("planning.error"));
    }
  }

  return (
    <Dialog open={goal !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>{t("planning.contribute.title", { name: goal?.name ?? "" })}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>
              {t("planning.amount")} ({currency})
            </Label>
            <Input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("planning.madeOn")}</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("planning.contribNote")}</Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("planning.contribNotePh")}
              maxLength={200}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("planning.cancel")}
          </Button>
          <Button onClick={save} disabled={!valid || contribute.isPending}>
            {t("planning.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
