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
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  EXPENSE_CATEGORIES,
  createExpense,
  createRecurringExpense,
  updateExpense,
  type Expense,
  type ExpenseCategory,
} from "@/features/expenses/services/expenses";
import { listTaxCategories } from "@/features/expenses/services/tax";
import { listProperties } from "@/features/properties/services/properties";
import { useTranslation, t, type TranslationKey } from "@/shared/i18n";

const schema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  tax_category_id: z.string().uuid("Please select a valid tax category"),
  spent_on: z.string().min(1),
  property_id: z.string().nullable(),
  frequency: z.enum(["one_time", "monthly", "quarterly", "yearly"]).default("one_time"),
  notes: z.string().trim().max(500).optional(),
});

export function ExpenseFormDialog({
  trigger,
  expense,
}: {
  trigger: React.ReactNode;
  /** When set, the dialog edits this expense instead of creating a new one. */
  expense?: Expense;
}) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const isEdit = !!expense;

  const { data: properties = [] } = useQuery({
    queryKey: ["properties"],
    queryFn: listProperties,
    enabled: open,
  });

  const { data: taxCategories = [] } = useQuery({
    queryKey: ["taxCategories"],
    queryFn: listTaxCategories,
    enabled: open,
  });

  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [taxCategoryId, setTaxCategoryId] = useState<string>(expense?.tax_category_id ?? "");
  const [spentOn, setSpentOn] = useState(expense?.spent_on ?? today);
  const [propertyId, setPropertyId] = useState<string>(expense?.property_id ?? "none");
  const [expenseType, setExpenseType] = useState<"operating" | "capital">(
    expense?.expense_type === "capital" ? "capital" : "operating",
  );
  const [frequency, setFrequency] = useState<"one_time" | "monthly" | "quarterly" | "yearly">(
    "one_time",
  );
  const [notes, setNotes] = useState(expense?.notes ?? "");

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = schema.safeParse({
        amount,
        tax_category_id: taxCategoryId,
        spent_on: spentOn,
        property_id: propertyId === "none" ? null : propertyId,
        frequency,
        notes: notes || undefined,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);

      const taxCat = taxCategories.find((tc) => tc.id === parsed.data.tax_category_id);
      const nameKey = taxCat?.name_key || "";
      let legacyCategory: ExpenseCategory = "other";
      if (nameKey.includes("utilities")) legacyCategory = "utilities";
      else if (nameKey.includes("furniture")) legacyCategory = "furniture";
      else if (nameKey.includes("insurance")) legacyCategory = "insurance";
      else if (nameKey.includes("maintenance")) legacyCategory = "maintenance";
      else if (nameKey.includes("property_tax")) legacyCategory = "taxes";

      if (expense) {
        return updateExpense(expense.id, {
          amount: parsed.data.amount,
          category: legacyCategory,
          expense_type: expenseType,
          tax_category_id: parsed.data.tax_category_id,
          spent_on: parsed.data.spent_on,
          property_id: parsed.data.property_id,
          notes: parsed.data.notes ?? null,
        });
      }

      if (parsed.data.frequency === "one_time" || expenseType === "capital") {
        return createExpense({
          amount: parsed.data.amount,
          category: legacyCategory,
          expense_type: expenseType,
          tax_category_id: parsed.data.tax_category_id,
          spent_on: parsed.data.spent_on,
          property_id: parsed.data.property_id,
          recurring: false,
          frequency: null,
          notes: parsed.data.notes,
        });
      } else {
        return createRecurringExpense({
          amount: parsed.data.amount,
          category: legacyCategory,
          expense_type: expenseType,
          tax_category_id: parsed.data.tax_category_id,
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
      if (!isEdit) {
        setAmount("");
        setNotes("");
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit expense" : t("dialog.addExpense")}</DialogTitle>
          <DialogDescription>Track a single charge or a recurring cost.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <label
            htmlFor="initial-investment"
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/50 bg-muted/30 p-3"
          >
            <Checkbox
              id="initial-investment"
              className="mt-0.5"
              checked={expenseType === "capital"}
              onCheckedChange={(v) => {
                const on = v === true;
                setExpenseType(on ? "capital" : "operating");
                if (on) setFrequency("one_time");
              }}
            />
            <span className="text-[13px]">
              <span className="font-medium text-foreground">Capital expenditure (CapEx)</span>
              <span className="mt-0.5 block text-muted-foreground">
                Increases the value of your investment in the property (furniture, A/C, renovation).
                Added to the invested amount, not to running costs.
              </span>
            </span>
          </label>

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
            <Label>{t("dialog.taxCategory" as TranslationKey)}</Label>
            <Select value={taxCategoryId} onValueChange={setTaxCategoryId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a tax category..." />
              </SelectTrigger>
              <SelectContent>
                {taxCategories.map((c) => {
                  const translated = t(c.name_key as TranslationKey);
                  const label = translated === c.name_key ? c.default_name : translated;
                  return (
                    <SelectItem key={c.id} value={c.id}>
                      {label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("dialog.property" as TranslationKey)}</Label>
            <Select value={propertyId} onValueChange={setPropertyId}>
              <SelectTrigger>
                <SelectValue placeholder={t("dialog.unassigned" as TranslationKey)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("dialog.unassigned" as TranslationKey)}</SelectItem>
                {properties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {expenseType === "operating" && !isEdit && (
            <div className="space-y-1.5">
              <Label>{t("dialog.repeat" as TranslationKey)}</Label>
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
                  <SelectItem value="one_time">{t("dialog.oneTime" as TranslationKey)}</SelectItem>
                  <SelectItem value="monthly">{t("dialog.monthly" as TranslationKey)}</SelectItem>
                  <SelectItem value="quarterly">{t("dialog.quarterly" as TranslationKey)}</SelectItem>
                  <SelectItem value="yearly">{t("dialog.yearly" as TranslationKey)}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="notes">{t("dialog.notes")}</Label>
            <Textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Description (optional)"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("dialog.cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? t("dialog.saving" as TranslationKey)
                : t("dialog.saveExpense" as TranslationKey)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
