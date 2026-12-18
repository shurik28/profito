import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { SectionCard } from "@/components/shared/SectionCard";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listAssetsByCategory } from "@/features/assets/services/assets";
import { useTranslation } from "@/shared/i18n";
import { getRentSettings, saveRentSettings } from "../services/rent";

const NONE = "none";

/** Choose which card this property's rent is paid to, and whether it is credited automatically. */
export function RentToCardSetting({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const settingsQ = useQuery({
    queryKey: ["rent-settings", propertyId],
    queryFn: () => getRentSettings(propertyId),
  });
  const cardsQ = useQuery({
    queryKey: ["assets", "cash"],
    queryFn: () => listAssetsByCategory("cash"),
  });
  const save = useMutation({
    mutationFn: (v: { targetAssetId: string; autoCredit: boolean } | null) =>
      saveRentSettings(propertyId, v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rent-settings", propertyId] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const cards = cardsQ.data ?? [];
  const current = settingsQ.data;
  if (cards.length === 0 && !current) return null;

  return (
    <SectionCard title={t("rent.toCard")} description={t("rent.toCardDesc")}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>{t("rent.card")}</Label>
          <Select
            value={current?.targetAssetId ?? NONE}
            onValueChange={(v) =>
              save.mutate(
                v === NONE ? null : { targetAssetId: v, autoCredit: current?.autoCredit ?? false },
              )
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>{t("rent.noCard")}</SelectItem>
              {cards.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name} ({c.currency})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {current && (
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label>{t("rent.auto")}</Label>
              <p className="text-xs text-muted-foreground">{t("rent.autoDesc")}</p>
            </div>
            <Switch
              checked={current.autoCredit}
              onCheckedChange={(v) =>
                save.mutate({ targetAssetId: current.targetAssetId, autoCredit: v })
              }
            />
          </div>
        )}
      </div>
    </SectionCard>
  );
}
