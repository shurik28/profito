import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";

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

import { updateProperty, type Property } from "@/features/properties/services/properties";
import { createIncome } from "@/features/expenses/services/income";
import { useTranslation, t } from "@/shared/i18n";

export type RentPeriod = {
  id?: string;
  amount: number;
  startDate: string;
  endDate?: string | null;
};

export function UpdateRentDialog({
  property,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  editingPeriod,
}: {
  property: Property;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  editingPeriod?: RentPeriod | null;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = setControlledOpen !== undefined ? setControlledOpen : setInternalOpen;
  const { t } = useTranslation();

  const [amount, setAmount] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");

  useEffect(() => {
    if (open) {
      if (editingPeriod) {
        setAmount(editingPeriod.amount.toString());
        setEffectiveFrom(editingPeriod.startDate);
      } else {
        setAmount(property?.estimated_monthly_rent?.toString() ?? "");
        setEffectiveFrom(new Date().toISOString().slice(0, 10));
      }
    }
  }, [open, editingPeriod, property?.estimated_monthly_rent]);

  const qc = useQueryClient();

  const updateRentMutation = useMutation({
    mutationFn: async () => {
      const newRent = Number(amount);
      if (!amount || !Number.isFinite(newRent) || newRent <= 0) {
        throw new Error("Enter a valid rent amount");
      }
      if (!effectiveFrom) {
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

      let rentPeriods: RentPeriod[] = [];
      if (Array.isArray(meta.rentPeriods)) {
        rentPeriods = [...meta.rentPeriods];
      }

      let updatedEstimatedRent = Number(property.estimated_monthly_rent || 0);

      if (editingPeriod && editingPeriod.id) {
        // Edit existing period
        const idx = rentPeriods.findIndex((p) => p.id === editingPeriod.id);
        if (idx !== -1) {
          // Update the period's data
          rentPeriods[idx].amount = newRent;
          rentPeriods[idx].startDate = effectiveFrom;

          // Re-sort chronologically in case the date was changed significantly
          rentPeriods.sort((a, b) => a.startDate.localeCompare(b.startDate));

          // Re-calculate all end dates to ensure no overlaps or corruption
          for (let i = 0; i < rentPeriods.length; i++) {
            if (i < rentPeriods.length - 1) {
              const nextStart = new Date(rentPeriods[i + 1].startDate);
              nextStart.setDate(nextStart.getDate() - 1);
              rentPeriods[i].endDate = nextStart.toISOString().slice(0, 10);
            } else {
              rentPeriods[i].endDate = null;
            }
          }

          // Ensure estimated_monthly_rent matches the currently active (latest) period
          updatedEstimatedRent = rentPeriods[rentPeriods.length - 1].amount;
        }
      } else {
        const newStart = new Date(effectiveFrom);

        // Prevent creating a new period with the exact same amount as the latest one
        if (rentPeriods.length > 0) {
          const sortedTemp = [...rentPeriods].sort((a, b) =>
            a.startDate.localeCompare(b.startDate),
          );
          const latestPeriod = sortedTemp[sortedTemp.length - 1];
          if (latestPeriod && Number(latestPeriod.amount) === newRent) {
            throw new Error(`The monthly rent is already $${newRent}. No change recorded.`);
          }
        }

        // Only a rented property had an earlier rent; otherwise the estimate is not history.
        if (rentPeriods.length === 0 && property.usage_status === "rented") {
          const initialStart =
            property.rental_start_date ||
            property.purchase_date ||
            new Date(newStart.getFullYear(), newStart.getMonth() - 6, 1).toISOString().slice(0, 10);

          const prevEnd = new Date(newStart);
          prevEnd.setDate(prevEnd.getDate() - 1);
          const prevEndStr = prevEnd.toISOString().slice(0, 10);

          rentPeriods.push({
            id:
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : "rp-" + Math.random().toString(36).substring(2, 9),
            amount: Number(property.estimated_monthly_rent || 0),
            startDate: initialStart,
            endDate: prevEndStr,
          });
        }

        // Add the new rent period
        rentPeriods.push({
          id:
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : "rp-" + Math.random().toString(36).substring(2, 9),
          amount: newRent,
          startDate: effectiveFrom,
          endDate: null,
        });

        // Re-sort chronologically and recalculate end dates for everything
        rentPeriods.sort((a, b) => a.startDate.localeCompare(b.startDate));
        for (let i = 0; i < rentPeriods.length; i++) {
          if (i < rentPeriods.length - 1) {
            const nextStart = new Date(rentPeriods[i + 1].startDate);
            nextStart.setDate(nextStart.getDate() - 1);
            rentPeriods[i].endDate = nextStart.toISOString().slice(0, 10);
          } else {
            rentPeriods[i].endDate = null;
          }
        }

        updatedEstimatedRent = rentPeriods[rentPeriods.length - 1].amount;

        // Also create an income entry only if it's a NEW rent period
        await createIncome({
          property_id: property.id,
          amount: newRent,
          source: "rent",
          received_on: effectiveFrom,
        }).catch(() => null);
      }

      meta.rentPeriods = rentPeriods;

      await updateProperty(property.id, {
        estimated_monthly_rent: updatedEstimatedRent,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        metadata: meta as any,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", property.id] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["income"] });
      toast.success(t("toast.rentUpdated"));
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
            <Sparkles className="size-4 text-primary" /> {t("dialog.updateRent")}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="rent-amount" className="text-xs">
              {t("dialog.currentRent")}
            </Label>
            <div className="relative">
              <Input
                id="rent-amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="h-11 rounded-xl"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="effective-date" className="text-xs">
              {t("dialog.startDate")}
            </Label>
            <Input
              id="effective-date"
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
          <Button
            className="w-full rounded-xl h-11"
            disabled={updateRentMutation.isPending}
            onClick={() => updateRentMutation.mutate()}
          >
            {updateRentMutation.isPending ? "Saving..." : t("dialog.saveValue")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
