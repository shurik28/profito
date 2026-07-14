import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  EXPENSE_CATEGORIES,
  createExpense,
  createRecurringExpense,
  type ExpenseCategory,
} from "@/features/expenses/services/expenses";
import { listProperties } from "@/features/properties/services/properties";
import { useTranslation, t } from "@/shared/i18n";

const schema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  category: z.enum([
    "utilities",
    "repairs",
    "insurance",
    "taxes",
    "mortgage",
    "furniture",
    "maintenance",
    "other",
  ]),
  spent_on: z.string().min(1),
  property_id: z.string().nullable(),
  frequency: z.enum(["one_time", "monthly", "quarterly", "yearly"]).default("one_time"),
  notes: z.string().trim().max(500).optional(),
});

export function ExpenseFormDialog({ trigger }: { trigger: React.ReactNode }) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const { data: properties = [] } = useQuery({
    queryKey: ["properties"],
    queryFn: listProperties,
    enabled: open,
  });

  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("utilities");
  const [spentOn, setSpentOn] = useState(today);
  const [propertyId, setPropertyId] = useState<string>("none");
  const [frequency, setFrequency] = useState<"one_time" | "monthly" | "quarterly" | "yearly">(
    "one_time",
  );
  const [notes, setNotes] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = schema.safeParse({
        amount,
        category,
        spent_on: spentOn,
        property_id: propertyId === "none" ? null : propertyId,
        frequency,
        notes: notes || undefined,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);

      if (parsed.data.frequency === "one_time") {
        return createExpense({
          amount: parsed.data.amount,
          category: parsed.data.category,
          spent_on: parsed.data.spent_on,
          property_id: parsed.data.property_id,
          recurring: false,
          frequency: null,
          notes: parsed.data.notes,
        });
      } else {
        return createRecurringExpense({
          amount: parsed.data.amount,
          category: parsed.data.category,
          frequency: parsed.data.frequency as "monthly" | "quarterly" | "yearly",
          start_date: parsed.data.spent_on,
          last_generated_date: parsed.data.spent_on,
          status: "active",
          property_id: parsed.data.property_id,
          notes: parsed.data.notes,
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(t("toast.expRecorded"));
      setOpen(false);
      setAmount("");
      setNotes("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("dialog.addExpense")}</DialogTitle>
          <DialogDescription>Track a single charge or a recurring cost.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="amount">{t("dialog.amount")}</Label>
              <Input
                id="amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="date">{t("dialog.date")}</Label>
              <Input
                id="date"
                type="date"
                value={spentOn}
                onChange={(e) => setSpentOn(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as ExpenseCategory)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPENSE_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Property</Label>
            <Select value={propertyId} onValueChange={setPropertyId}>
              <SelectTrigger>
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {properties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Repeat this expense</Label>
            <Select
              value={frequency}
              onValueChange={(v) =>
                setFrequency(v as "one_time" | "monthly" | "quarterly" | "yearly")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="one_time">One Time</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="quarterly">Quarterly</SelectItem>
                <SelectItem value="yearly">Yearly</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">{t("dialog.notes")}</Label>
            <Textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("dialog.notesOptional")}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("dialog.cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
