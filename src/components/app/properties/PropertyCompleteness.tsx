import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dataCompletenessPct, missingFields } from "@/analytics/health";
import type { Property } from "@/services/properties";
import { cn } from "@/lib/utils";

export function PropertyCompleteness({
  property,
  onAction,
}: {
  property: Property;
  onAction: (field: string) => void;
}) {
  const percent = dataCompletenessPct(property);
  if (percent >= 100) return null;

  const missing = missingFields(property);

  const suggestionText = (field: string) => {
    switch (field) {
      case "property_type":
        return "Add property type";
      case "area_sqm":
        return "Add square meters";
      case "rooms":
        return "Add room count";
      case "renovation_level":
        return "Add renovation details";
      case "city":
        return "Add location details";
      case "purchase_date":
        return "Add purchase date";
      case "estimated_value":
        return "Add estimated value";
      case "photos":
        return "Add property photos";
      default:
        return `Add ${field.replace("_", " ")}`;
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
            Investment Profile
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed max-w-md">
            Add more information to unlock deeper investment insights. The more complete the data,
            the more valuable the insights become.
          </p>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="pt-2 border-t border-primary/10">
          <h4 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2.5">
            Suggested Actions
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
