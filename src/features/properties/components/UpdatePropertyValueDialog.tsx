import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DollarSign } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  updateProperty,
  type Property,
  type PropertyValueRecord,
} from "@/features/properties/services/properties";
import { useTranslation, t } from "@/shared/i18n";

export function UpdatePropertyValueDialog({
  property,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
}: {
  property: Property;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = setControlledOpen !== undefined ? setControlledOpen : setInternalOpen;
  const { t } = useTranslation();

  const [amount, setAmount] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [source, setSource] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setAmount(
        property?.estimated_value?.toString() ?? property?.purchase_price?.toString() ?? "",
      );
      setEffectiveDate(new Date().toISOString().slice(0, 10));
      setSource("Owner Estimate");
      setNotes("");
    }
  }, [open, property?.estimated_value, property?.purchase_price]);

  const qc = useQueryClient();

  const updateValueMutation = useMutation({
    mutationFn: async () => {
      const newValue = Number(amount);
      if (!amount || !Number.isFinite(newValue) || newValue <= 0) {
        throw new Error("Enter a valid property value");
      }
      if (!effectiveDate) {
        throw new Error("Select an effective date");
      }

      // Load metadata
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let meta: Record<string, any> = {};
      try {
        const parsed =
          typeof property.metadata === "string"
            ? JSON.parse(property.metadata || "{}")
            : property.metadata;
        if (parsed && typeof parsed === "object") {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          meta = parsed as Record<string, any>;
        }
      } catch {
        meta = {};
      }

      let valueHistory: PropertyValueRecord[] = [];
      if (Array.isArray(meta.property_value_history)) {
        valueHistory = [...meta.property_value_history];
      }

      // Create new record
      valueHistory.push({
        id:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : "val-" + Math.random().toString(36).substring(2, 9),
        value: newValue,
        effectiveDate: effectiveDate,
        source: source,
        notes: notes.trim() || undefined,
      });

      // Sort chronologically
      valueHistory.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));

      meta.property_value_history = valueHistory;

      // Update the property's estimated_value to the latest chronological value
      const updatedEstimatedValue = valueHistory[valueHistory.length - 1].value;

      await updateProperty(property.id, {
        estimated_value: updatedEstimatedValue,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        metadata: meta as any,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", property.id] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["events"] });
      toast.success(t("toast.valUpdated"));
      setOpen(false);
    },
    onError: (e: Error) => {
      toast.error(e.message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="rounded-3xl max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <DollarSign className="size-4 text-primary" /> {t("dialog.updateValue")}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="prop-value" className="text-xs">
              {t("calc.table.value")}
            </Label>
            <div className="relative">
              <Input
                id="prop-value"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="h-11 rounded-xl"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground/50">
                USD
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="effective-date" className="text-xs">
              Effective Date
            </Label>
            <Input
              id="effective-date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="source" className="text-xs">
              Source
            </Label>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger id="source" className="h-11 rounded-xl">
                <SelectValue placeholder="Select a source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Owner Estimate">Owner Estimate</SelectItem>
                <SelectItem value="Market Research">Market Research</SelectItem>
                <SelectItem value="Appraisal">Appraisal</SelectItem>
                <SelectItem value="Purchase Price">Purchase Price</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-xs">
              Optional Notes
            </Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="E.g., Based on recent comparable sales"
              className="rounded-xl resize-none"
              rows={2}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            className="rounded-xl"
            onClick={() => setOpen(false)}
          >
            {t("dialog.cancel")}
          </Button>
          <Button
            type="button"
            className="rounded-xl"
            disabled={updateValueMutation.isPending}
            onClick={() => updateValueMutation.mutate()}
          >
            {updateValueMutation.isPending ? "Saving..." : t("dialog.saveValue")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
