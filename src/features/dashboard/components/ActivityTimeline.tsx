import { useState, useMemo } from "react";
import { format } from "date-fns";
import {
  Home,
  TrendingUp,
  TrendingDown,
  Receipt,
  CalendarClock,
  Settings,
  DollarSign,
  Camera,
  ChevronDown,
  Coins,
} from "lucide-react";
import type { InvestmentEvent } from "@/features/dashboard/services/events";

export const EVENT_ICONS: Record<string, React.ElementType> = {
  property_created: Home,
  property_updated: Settings,
  property_photo_added: Camera,
  property_value_updated: TrendingUp,
  rental_started: Coins,
  rent_increased: TrendingUp,
  rent_decreased: TrendingDown,
  expense_added: Receipt,
  capital_improvement_added: Home,
  recurring_expense_created: CalendarClock,
  recurring_expense_paused: CalendarClock,
  recurring_expense_updated: CalendarClock,
  purchase_price_updated: DollarSign,
  estimated_value_updated: TrendingUp,
  strategy_changed: Settings,
};

export const EVENT_COLORS: Record<string, string> = {
  property_created: "bg-blue-500/10 text-blue-500",
  property_updated: "bg-slate-500/10 text-slate-500",
  property_photo_added: "bg-purple-500/10 text-purple-500",
  property_value_updated: "bg-emerald-500/10 text-emerald-500",
  rental_started: "bg-emerald-500/10 text-emerald-500",
  rent_increased: "bg-emerald-500/10 text-emerald-500",
  rent_decreased: "bg-red-500/10 text-red-500",
  expense_added: "bg-red-500/10 text-red-500",
  capital_improvement_added: "bg-emerald-500/10 text-emerald-500",
  recurring_expense_created: "bg-amber-500/10 text-amber-500",
  recurring_expense_paused: "bg-slate-500/10 text-slate-500",
  recurring_expense_updated: "bg-amber-500/10 text-amber-500",
  purchase_price_updated: "bg-blue-500/10 text-blue-500",
  estimated_value_updated: "bg-emerald-500/10 text-emerald-500",
  strategy_changed: "bg-slate-500/10 text-slate-500",
};

import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import { Money } from "@/components/shared/Money";
import type { Property } from "@/features/properties/services/properties";
import { cn } from "@/shared/lib/utils";
import { useTranslation } from "@/shared/i18n";

export function ActivityTimeline({
  events,
  limit,
  properties,
  onEditProperty,
  onEditRent,
}: {
  events: InvestmentEvent[];
  limit?: number;
  properties?: Property[];
  onEditProperty?: (propertyId?: string, event?: InvestmentEvent) => void;
  onEditRent?: (propertyId?: string, event?: InvestmentEvent) => void;
}) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const propMap = useMemo(() => new Map(properties?.map((p) => [p.id, p])), [properties]);

  // If limit is provided from outside (e.g. 5 on dashboard), we respect it as the max events ever shown.
  // Wait, the user wants the ability to scroll through the full timeline.
  // If `limit` is passed, maybe we should ignore it so the "Show more" button can reveal the rest?
  // Let's use `limit` as the initial cutoff if it's not expanded.

  const initialCutoff = limit ?? 4;
  const shouldTruncate = events.length > initialCutoff + 1; // +1 so we don't truncate just to hide 1 event
  const displayEvents = !isExpanded && shouldTruncate ? events.slice(0, initialCutoff) : events;

  const grouped = useMemo(() => {
    const groups: Record<string, InvestmentEvent[]> = {};
    for (const e of displayEvents) {
      const m = format(new Date(e.occurred_at), "MMMM yyyy");
      if (!groups[m]) groups[m] = [];
      groups[m].push(e);
    }
    return groups;
  }, [displayEvents]);

  if (events.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground bg-card rounded-xl border border-border border-dashed">
        <p className="text-sm">{t("dash.noActivity")}</p>
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        className={cn(
          "space-y-6 transition-all duration-500",
          !isExpanded && shouldTruncate && "max-h-[400px] overflow-hidden",
        )}
      >
        {(() => {
          let globalIndex = 0;
          return Object.entries(grouped).map(([month, monthEvents]) => (
            <div key={month} className="space-y-3">
              <h3 className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground sticky top-0 bg-card/95 backdrop-blur py-1 z-10 w-fit md:mx-auto md:px-4">
                {month}
              </h3>
              <div className="space-y-4 relative before:absolute before:inset-0 before:ml-4 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border/60 before:to-transparent">
                {monthEvents.map((event) => {
                  const Icon = EVENT_ICONS[event.event_type] || Settings;
                  const colorClass =
                    EVENT_COLORS[event.event_type] || "bg-slate-500/10 text-slate-500";
                  const propName = propMap.get(event.property_id || "")?.name;
                  const isRight = globalIndex % 2 === 0;
                  globalIndex++;

                  return (
                    <div
                      key={event.id}
                      className={cn(
                        "relative flex items-center justify-between md:justify-normal group is-active",
                        isRight ? "md:flex-row-reverse" : "md:flex-row",
                      )}
                    >
                      <div
                        className={cn(
                          "flex items-center justify-center w-8 h-8 rounded-full border-[3px] border-card shrink-0 z-10 bg-card md:order-1",
                          isRight ? "md:-translate-x-1/2" : "md:translate-x-1/2",
                        )}
                      >
                        <div
                          className={`w-full h-full rounded-full flex items-center justify-center ${colorClass}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                      </div>

                      <div className="w-[calc(100%-3rem)] md:w-[calc(50%-2rem)] p-3 rounded-2xl border border-border/40 bg-card hover:bg-muted/30 transition-colors">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-1.5">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <h4 className="text-[13px] font-semibold text-foreground leading-tight truncate">
                              {event.title}
                            </h4>
                            {propName && (
                              <span className="text-[9px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded-md font-medium truncate max-w-[100px] sm:max-w-none">
                                {propName}
                              </span>
                            )}
                          </div>
                          <time className="text-[10px] text-muted-foreground shrink-0 font-medium">
                            {format(new Date(event.occurred_at), "MMM d")}
                          </time>
                        </div>

                        {event.description && (
                          <p className="text-xs text-muted-foreground/80 leading-snug">
                            {event.description}
                          </p>
                        )}

                        {(event.amount !== null || event.old_amount !== null) && (
                          <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium">
                            {event.old_amount !== null && (
                              <span className="line-through text-muted-foreground/50">
                                <Money value={event.old_amount} />
                              </span>
                            )}
                            {event.old_amount !== null && event.amount !== null && (
                              <span className="text-muted-foreground/40">→</span>
                            )}
                            {event.amount !== null && (
                              <span className="text-foreground">
                                <Money value={event.amount} />
                              </span>
                            )}
                          </div>
                        )}

                        {/* Editable Actions */}
                        {(() => {
                          const isRentEvent = [
                            "rental_started",
                            "rent_increased",
                            "rent_decreased",
                          ].includes(event.event_type);
                          const isPropertyEvent = [
                            "property_created",
                            "purchase_price_updated",
                            "estimated_value_updated",
                            "property_value_updated",
                          ].includes(event.event_type);

                          const canEdit =
                            (isRentEvent && onEditRent) || (isPropertyEvent && onEditProperty);

                          if (!canEdit) return null;

                          return (
                            <div className="mt-2.5 flex justify-end opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-[10px] text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg px-2 -mr-2"
                                onClick={() => {
                                  if (isRentEvent && onEditRent)
                                    onEditRent(event.property_id || undefined, event);
                                  if (isPropertyEvent && onEditProperty)
                                    onEditProperty(event.property_id || undefined, event);
                                }}
                              >
                                <Pencil className="size-2.5 mr-1" />
                                {t("dash.edit")}
                              </Button>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ));
        })()}
      </div>

      {!isExpanded && shouldTruncate && (
        <div className="absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-card via-card/80 to-transparent flex items-end justify-center pb-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsExpanded(true)}
            className="rounded-full bg-card shadow-sm border-border text-xs h-8"
          >
            <ChevronDown className="w-3.5 h-3.5 mr-1.5" />
            {t("dash.showFullHistory")}
          </Button>
        </div>
      )}
    </div>
  );
}
