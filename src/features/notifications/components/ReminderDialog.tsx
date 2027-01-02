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
import { REMINDER_FREQUENCIES, type Reminder } from "@/shared/contracts";
import { useTranslation } from "@/shared/i18n";
import { toIso, type Frequency } from "../logic/schedule";
import { useReminderMutations } from "../hooks/use-reminders";

/** Create or edit a custom reminder: what, how often, from when. */
export function ReminderDialog({
  open,
  onOpenChange,
  reminder,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reminder: Reminder | null;
}) {
  const { t } = useTranslation();
  const { create, update, remove } = useReminderMutations();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [date, setDate] = useState(toIso(new Date()));

  useEffect(() => {
    if (!open) return;
    setTitle(reminder?.title ?? "");
    setBody(reminder?.body ?? "");
    setFrequency((reminder?.frequency as Frequency) ?? "monthly");
    setDate(reminder?.due_on ?? toIso(new Date()));
  }, [open, reminder]);

  const valid = title.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date);

  async function save() {
    const day = Number(date.slice(8, 10));
    const input = {
      source: "custom" as const,
      title: title.trim(),
      body: body.trim() || null,
      frequency,
      // Monthly reminders repeat on this day (capped at 28 so every month has it).
      day_of_month: frequency === "monthly" ? Math.min(28, day) : null,
      due_on: date,
    };
    try {
      if (reminder) await update.mutateAsync({ id: reminder.id, input });
      else await create.mutateAsync(input);
      toast.success(t("reminder.saved"));
      onOpenChange(false);
    } catch {
      toast.error(t("planning.error"));
    }
  }

  async function del() {
    if (!reminder) return;
    try {
      await remove.mutateAsync(reminder.id);
      onOpenChange(false);
    } catch {
      toast.error(t("planning.error"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>{reminder ? t("reminder.edit") : t("reminder.new")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("reminder.title")}</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder={t("reminder.titlePh")}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("reminder.body")}</Label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={3} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("reminder.frequency")}</Label>
            <Select value={frequency} onValueChange={(v) => setFrequency(v as Frequency)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REMINDER_FREQUENCIES.map((f) => (
                  <SelectItem key={f} value={f}>
                    {t(`reminder.freq.${f}` as const)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{frequency === "monthly" ? t("reminder.startDate") : t("reminder.date")}</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            {frequency === "monthly" && (
              <p className="text-xs text-muted-foreground">{t("reminder.monthlyHint")}</p>
            )}
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          {reminder && (
            <Button variant="ghost" className="mr-auto text-destructive" onClick={del}>
              {t("reminder.delete")}
            </Button>
          )}
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("planning.cancel")}
          </Button>
          <Button onClick={save} disabled={!valid || create.isPending || update.isPending}>
            {t("planning.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
