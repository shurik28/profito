import { useMemo } from "react";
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
} from "lucide-react";
import type { InvestmentEvent } from "@/services/events";

export const EVENT_ICONS: Record<string, React.ElementType> = {
  property_created: Home,
  property_updated: Settings,
  property_photo_added: Camera,
  property_value_updated: TrendingUp,
  rental_started: Home,
  rent_increased: TrendingUp,
  rent_decreased: TrendingDown,
  expense_added: Receipt,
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
  recurring_expense_created: "bg-amber-500/10 text-amber-500",
  recurring_expense_paused: "bg-slate-500/10 text-slate-500",
  recurring_expense_updated: "bg-amber-500/10 text-amber-500",
  purchase_price_updated: "bg-blue-500/10 text-blue-500",
  estimated_value_updated: "bg-emerald-500/10 text-emerald-500",
  strategy_changed: "bg-slate-500/10 text-slate-500",
};

import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import { Money } from "@/components/app/Money";

export function ActivityTimeline({
  events,
  limit,
  onEditProperty,
  onEditRent,
}: {
  events: InvestmentEvent[];
  limit?: number;
  onEditProperty?: () => void;
  onEditRent?: () => void;
}) {
  const displayEvents = limit ? events.slice(0, limit) : events;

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
      <div className="text-center py-8 text-muted-foreground bg-card rounded-xl border border-border">
        <p>No activity recorded yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {Object.entries(grouped).map(([month, monthEvents]) => (
        <div key={month} className="space-y-4">
          <h3 className="text-sm font-semibold text-muted-foreground sticky top-0 bg-background/95 backdrop-blur py-2 z-10">
            {month}
          </h3>
          <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
            {monthEvents.map((event) => {
              const Icon = EVENT_ICONS[event.event_type] || Settings;
              const colorClass = EVENT_COLORS[event.event_type] || "bg-slate-500/10 text-slate-500";

              return (
                <div
                  key={event.id}
                  className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                >
                  <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-background shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10 bg-background">
                    <div
                      className={`w-full h-full rounded-full flex items-center justify-center ${colorClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl border border-border bg-card shadow-sm transition-all hover:shadow-md">
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="font-medium text-foreground">{event.title}</h4>
                      <time className="text-xs text-muted-foreground">
                        {format(new Date(event.occurred_at), "MMM d")}
                      </time>
                    </div>
                    {event.description && (
                      <p className="text-sm text-muted-foreground mt-1">{event.description}</p>
                    )}
                    {(event.amount !== null || event.old_amount !== null) && (
                      <div className="mt-2 flex items-center gap-2 text-sm">
                        {event.old_amount !== null && (
                          <span className="line-through text-muted-foreground opacity-70">
                            <Money value={event.old_amount} />
                          </span>
                        )}
                        {event.old_amount !== null && event.amount !== null && (
                          <span className="text-muted-foreground/50">→</span>
                        )}
                        {event.amount !== null && (
                          <span className="font-medium">
                            <Money value={event.amount} />
                          </span>
                        )}
                      </div>
                    )}
                    
                    {/* Editable Actions */}
                    {(() => {
                      const isRentEvent = ["rental_started", "rent_increased", "rent_decreased"].includes(event.event_type);
                      const isPropertyEvent = [
                        "property_created", 
                        "purchase_price_updated", 
                        "estimated_value_updated", 
                        "property_value_updated"
                      ].includes(event.event_type);
                      
                      const canEdit = (isRentEvent && onEditRent) || (isPropertyEvent && onEditProperty);
                      
                      if (!canEdit) return null;
                      
                      return (
                        <div className="mt-4 pt-3 border-t border-border/40 flex justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg px-2 -mr-2"
                            onClick={() => {
                              if (isRentEvent && onEditRent) onEditRent();
                              if (isPropertyEvent && onEditProperty) onEditProperty();
                            }}
                          >
                            <Pencil className="size-3 mr-1.5" />
                            Edit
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
      ))}
    </div>
  );
}
