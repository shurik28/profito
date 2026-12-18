import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/shared/SectionCard";
import { useTranslation } from "@/shared/i18n";
import { formatMoney } from "@/shared/lib/format";
import { formatDate } from "@/shared/i18n/utils";
import { confirmRentReceived, listPendingRent, skipRent } from "../services/rent";

/** Rent that came due and is waiting for a tap: "Received" adds it to the chosen card. */
export function RentDueCard() {
  const { t, bcp47 } = useTranslation();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["rent-pending"], queryFn: listPendingRent });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["rent-pending"] });
    qc.invalidateQueries({ queryKey: ["asset-totals"] });
    qc.invalidateQueries({ queryKey: ["assets"] });
    qc.invalidateQueries({ queryKey: ["portfolio-growth"] });
  };
  const confirm = useMutation({
    mutationFn: (id: string) => confirmRentReceived(id),
    onSuccess: () => {
      refresh();
      toast.success(t("rent.credited"));
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const skip = useMutation({
    mutationFn: (id: string) => skipRent(id),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  if (!data || data.length === 0) return null;
  return (
    <SectionCard title={t("rent.expected")} description={t("rent.expectedDesc")}>
      <ul className="space-y-3">
        {data.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {r.propertyName} · {formatMoney(r.amount, r.currency, bcp47)}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {formatDate(r.dueDate, bcp47)} → {r.cardName}
              </p>
            </div>
            <Button size="sm" disabled={confirm.isPending} onClick={() => confirm.mutate(r.id)}>
              {t("rent.received")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={skip.isPending}
              onClick={() => skip.mutate(r.id)}
            >
              {t("rent.skip")}
            </Button>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
