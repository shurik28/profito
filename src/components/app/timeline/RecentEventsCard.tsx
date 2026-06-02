import { format } from "date-fns";
import { Link } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import type { InvestmentEvent } from "@/services/events";
import type { Property } from "@/services/properties";
import { EVENT_ICONS, EVENT_COLORS } from "./ActivityTimeline";
import { Money } from "@/components/app/Money";

export function RecentEventsCard({
  events,
  properties,
}: {
  events: InvestmentEvent[];
  properties: Property[];
}) {
  const propMap = new Map(properties.map((p) => [p.id, p]));

  if (events.length === 0) {
    return (
      <div className="rounded-3xl border border-border/50 bg-card p-6 shadow-sm">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">
          Recent Investment Events
        </h4>
        <div className="text-center py-6 text-muted-foreground text-sm rounded-2xl border border-dashed border-border bg-muted/20">
          <p>No recent investment activity.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-border/50 bg-card p-6 shadow-sm flex flex-col h-full">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-5">
        Recent Investment Events
      </h4>
      <div className="space-y-4 flex-1">
        {events.map((event) => {
          const prop = propMap.get(event.property_id || "");
          const Icon = EVENT_ICONS[event.event_type] || Settings;
          const colorClass = EVENT_COLORS[event.event_type] || "bg-slate-500/10 text-slate-500";

          return (
            <Link
              key={event.id}
              to="/properties/$propertyId"
              params={{ propertyId: event.property_id! }}
              className="group flex gap-4 p-3 -mx-3 rounded-2xl hover:bg-muted/40 transition-colors border border-transparent hover:border-border/50"
            >
              <div className={`flex items-center justify-center size-10 rounded-full shrink-0 ${colorClass}`}>
                <Icon className="size-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start">
                  <h5 className="text-sm font-semibold text-foreground truncate pr-2">
                    {event.title}
                  </h5>
                  <span className="text-[10px] text-muted-foreground shrink-0 mt-0.5">
                    {format(new Date(event.occurred_at), "MMM d, yyyy")}
                  </span>
                </div>
                {prop && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {prop.name}
                  </p>
                )}
                {(event.amount !== null || event.old_amount !== null) && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                    {event.old_amount !== null && (
                      <span className="line-through text-muted-foreground/70">
                        <Money value={event.old_amount} />
                      </span>
                    )}
                    {event.old_amount !== null && event.amount !== null && (
                      <span className="text-muted-foreground/50">→</span>
                    )}
                    {event.amount !== null && (
                      <span className="font-semibold text-foreground">
                        <Money value={event.amount} />
                      </span>
                    )}
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
