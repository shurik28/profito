import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dataCompletenessPct, missingFields } from "@/features/analytics/logic/health";
import type { Property } from "@/features/properties/services/properties";
import { cn } from "@/shared/lib/utils";
import { useTranslation } from "@/shared/i18n";

export function PropertyCompleteness({
  property,
  onAction,
}: {
  property: Property;
  onAction: (field: string) => void;
}) {
  const { t } = useTranslation();
  const percent = dataCompletenessPct(property);
  if (percent >= 100) return null;

  const missing = missingFields(property);

  const suggestionText = (field: string) => {
    switch (field) {
      case "property_type":
        return t("dash.sugPropType");
      case "area_sqm":
        return t("dash.sugArea");
      case "rooms":
        return t("dash.sugRooms");
      case "renovation_level":
        return t("dash.sugRenov");
      case "city":
        return t("dash.sugLocation");
      case "purchase_date":
        return t("dash.sugPurchaseDate");
      case "estimated_value":
        return t("dash.sugEstValue");
      case "photos":
        return t("dash.sugPhotos");
      default:
        return `${t("dash.sugAdd")} ${field.replace("_", " ")}`;
    }
  };

  return (
    <div className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/5 via-primary/[0.02] to-transparent p-5 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {/* Score indicator */}
        <div className="relative shrink-0 flex items-center justify-center size-16">
          <svg viewBox="0 0 36 36" className="size-full -rotate-90">
            <circle
              cx="18"
              cy="18"
              r="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className="text-muted/40"
            />
            <circle
              cx="18"
              cy="18"
              r="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeDasharray={`${percent} 100`}
              className="text-primary transition-all duration-1000 ease-in-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[13px] font-bold text-foreground">{percent}%</span>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold tracking-wide text-foreground">
            <Sparkles className="size-4 text-primary" />
            {t("dash.invProfile")}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed max-w-md">
            {t("dash.invProfileDesc")}
          </p>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="pt-2 border-t border-primary/10">
          <h4 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2.5">
            {t("dash.sugActions")}
          </h4>
          <div className="flex flex-wrap gap-2">
            {missing.map((f) => (
              <Button
                key={f}
                variant="secondary"
                size="sm"
                onClick={() => onAction(f)}
                className={cn(
                  "rounded-xl text-xs h-7 px-3 bg-card border shadow-sm",
                  "hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all text-muted-foreground",
                )}
              >
                {suggestionText(f)}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
