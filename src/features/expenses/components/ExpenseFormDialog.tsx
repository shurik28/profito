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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  EXPENSE_CATEGORIES,
  createExpense,
  createRecurringExpense,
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

export function ExpenseFormDialog({ trigger }: { trigger: React.ReactNode }) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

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
  const [amount, setAmount] = useState("");
  const [taxCategoryId, setTaxCategoryId] = useState<string>("");
  const [spentOn, setSpentOn] = useState(today);
  const [propertyId, setPropertyId] = useState<string>("none");
  const [expenseType, setExpenseType] = useState<"operating" | "capital">("operating");
  const [frequency, setFrequency] = useState<"one_time" | "monthly" | "quarterly" | "yearly">(
    "one_time",
  );
  const [notes, setNotes] = useState("");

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
      else if (nameKey.includes("insurance")) legacyCategory = "insurance";
      else if (nameKey.includes("maintenance")) legacyCategory = "maintenance";
      else if (nameKey.includes("property_tax")) legacyCategory = "taxes";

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
          <Tabs value={expenseType} onValueChange={(v) => {
            setExpenseType(v as "operating" | "capital");
            if (v === "capital") setFrequency("one_time");
          }}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="operating">Property Expense</TabsTrigger>
              <TabsTrigger value="capital">Property Improvement</TabsTrigger>
            </TabsList>
            <div className="mt-3 text-[13px] text-muted-foreground bg-muted/30 p-3 rounded-lg border border-border/50">
              {expenseType === "operating" ? (
                <>
                  <p>Regular costs required to operate the property.</p>
                  <p className="mt-2 font-medium text-foreground">Examples:</p>
                  <ul className="list-disc pl-5 mt-1 space-y-0.5 opacity-90">
                    <li>Maintenance</li>
                    <li>Utilities</li>
                    <li>Insurance</li>
                    <li>Property taxes</li>
                    <li>Cleaning</li>
                  </ul>
                  <p className="mt-2 text-xs italic opacity-80">These expenses reduce operating profit.</p>
                </>
              ) : (
                <>
                  <p>Investments that improve or modernize the property.</p>
                  <p className="mt-2 font-medium text-foreground">Examples:</p>
                  <ul className="list-disc pl-5 mt-1 space-y-0.5 opacity-90">
                    <li>Renovation</li>
                    <li>New kitchen</li>
                    <li>Furniture</li>
                    <li>Appliances</li>
                    <li>Windows</li>
                    <li>Heating system</li>
                  </ul>
                  <p className="mt-2 text-xs italic opacity-80">These expenses increase the total invested capital but are not treated as monthly operating costs.</p>
                </>
              )}
            </div>
          </Tabs>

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
          {expenseType === "operating" && (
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
