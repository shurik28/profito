import { Bell, BellOff } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslation } from "@/shared/i18n";

export type AppNotification = { id: string; title: string; body?: string; unread?: boolean };

/**
 * Notification bell. The data source is not connected yet, so callers pass
 * `items` when available; with none it shows a calm empty state.
 */
export function NotificationsMenu({ items = [] }: { items?: AppNotification[] }) {
  const { t } = useTranslation();
  const hasUnread = items.some((i) => i.unread);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label={t("topbar.notifications")}
          className="surface-card relative grid size-11 place-items-center rounded-xl outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Bell className="size-5" strokeWidth={1.7} />
          {hasUnread && (
            <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-live ring-2 ring-card" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 rounded-2xl p-2">
        <div className="px-3 py-2 text-sm font-semibold">{t("topbar.notifications")}</div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
            <div className="grid size-11 place-items-center rounded-full bg-muted">
              <BellOff className="size-5 text-muted-foreground" strokeWidth={1.6} />
            </div>
            <p className="text-sm font-semibold">{t("topbar.notificationsEmpty")}</p>
            <p className="text-xs text-muted-foreground">{t("topbar.notificationsEmptyHint")}</p>
          </div>
        ) : (
          <ul className="max-h-80 overflow-auto">
            {items.map((i) => (
              <li key={i.id} className="rounded-xl px-3 py-2.5 hover:bg-muted">
                <p className="text-sm font-medium">{i.title}</p>
                {i.body && <p className="text-xs text-muted-foreground">{i.body}</p>}
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
