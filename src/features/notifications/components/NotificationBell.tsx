import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslation } from "@/shared/i18n";
import { useNotifications } from "../hooks/use-notifications";

/** The one bell of the app: every section's reminders show up here. */
export function NotificationBell() {
  const { t } = useTranslation();
  const { items, snooze } = useNotifications();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          aria-label={t("notifications.title")}
          className="surface-card relative size-11 rounded-xl hover:bg-muted"
        >
          <Bell className="size-[18px]" />
          {items.length > 0 && (
            <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              {items.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-1 rounded-3xl p-3">
        <p className="px-2 pt-1 pb-2 text-sm font-semibold">{t("notifications.title")}</p>
        {items.length === 0 ? (
          <p className="px-2 pb-2 text-sm text-muted-foreground">{t("notifications.empty")}</p>
        ) : (
          <div className="max-h-[60dvh] space-y-1 overflow-y-auto">
            {items.map((n) => (
              <div key={n.id} className="rounded-2xl bg-muted/50 p-3">
                <Link to={n.href} className="block space-y-0.5">
                  <p className="text-sm font-medium">{n.title}</p>
                  <p className="text-xs text-muted-foreground">{n.body}</p>
                </Link>
                <button
                  type="button"
                  onClick={() => snooze(n.id)}
                  className="mt-2 text-xs font-medium text-muted-foreground underline-offset-4 hover:underline"
                >
                  {t("notifications.later")}
                </button>
              </div>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
