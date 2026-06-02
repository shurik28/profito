import { useState } from "react";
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

import { updateProperty, type Property } from "@/services/properties";
import { createIncome } from "@/services/income";

export function UpdateRentDialog({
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
  
  const [amount, setAmount] = useState(property?.estimated_monthly_rent?.toString() ?? "");
  const [effectiveFrom, setEffectiveFrom] = useState(() => {
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });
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

      let rentPeriods: Array<{
        id?: string;
        amount: number;
        startDate: string;
        endDate?: string | null;
      }> = [];
      if (Array.isArray(meta.rentPeriods)) {
        rentPeriods = [...meta.rentPeriods];
      }

      const newStart = new Date(effectiveFrom);

      if (rentPeriods.length === 0) {
        // Create initial rent period if none exists
        // Start date is property rental_start_date, purchase date, or 6 months ago
        const initialStart =
          property.rental_start_date ||
          property.purchase_date ||
          new Date(newStart.getFullYear(), newStart.getMonth() - 6, 1).toISOString().slice(0, 10);

        // Calculate previous end date (day before new effective date)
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
      } else {
        // Set the end date of the last rent period to the day before the new effective date
        const lastPeriod = { ...rentPeriods[rentPeriods.length - 1] };

        const prevEnd = new Date(newStart);
        prevEnd.setDate(prevEnd.getDate() - 1);
        lastPeriod.endDate = prevEnd.toISOString().slice(0, 10);

        // Ensure id exists
        if (!lastPeriod.id) {
          lastPeriod.id =
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : "rp-" + Math.random().toString(36).substring(2, 9);
        }

        rentPeriods[rentPeriods.length - 1] = lastPeriod;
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

      // Save to metadata
      meta.rentPeriods = rentPeriods;

      // Update property in database
      await updateProperty(property.id, {
        estimated_monthly_rent: newRent,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        metadata: meta as any,
      });

      // Also create an income entry in standard DB table for the new rent period start
      await createIncome({
        property_id: property.id,
        amount: newRent,
        source: "rent",
        received_on: effectiveFrom,
      }).catch(() => null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", property.id] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["income"] });
      toast.success("Rental income history updated successfully");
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
            <Sparkles className="size-4 text-primary" /> Update Monthly Rent
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="rent-amount" className="text-xs">
              What is the new monthly rent?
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
              Effective from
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
            {updateRentMutation.isPending ? "Saving..." : "Save Rent Period"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
