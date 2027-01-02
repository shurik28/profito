import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslation } from "@/shared/i18n";
import { useNotifications } from "../hooks/use-notifications";
import type { AppNotification } from "../types";

/** The one bell of the app: the list shows short titles, a tap opens the full text. */
export function NotificationBell() {
  const { t } = useTranslation();
  const { items, snooze, markRead } = useNotifications();
  const [listOpen, setListOpen] = useState(false);
  const [selected, setSelected] = useState<AppNotification | null>(null);

  const open = (n: AppNotification) => {
    setListOpen(false);
    setSelected(n);
  };
  const close = () => setSelected(null);

  return (
    <>
      <Popover open={listOpen} onOpenChange={setListOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            aria-label={t("notifications.title")}
            className="surface-card relative size-11 shrink-0 rounded-xl hover:bg-muted"
          >
            <Bell className="size-5" />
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
                <button
                  key={n.id}
                  type="button"
                  onClick={() => open(n)}
                  className="flex w-full items-center gap-2 rounded-2xl bg-muted/50 p-3 text-left text-sm font-medium transition-colors hover:bg-muted"
                >
                  <span className="min-w-0 flex-1 truncate">{n.title}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          )}
        </PopoverContent>
      </Popover>

      <Dialog open={selected !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
          </DialogHeader>
          <p className="text-sm leading-relaxed text-muted-foreground">{selected?.body}</p>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                if (selected) snooze(selected.id);
                close();
              }}
            >
              {t("notifications.later")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (selected) markRead(selected.id);
                close();
              }}
            >
              {t("notifications.read")}
            </Button>
            {selected && (
              <Button asChild onClick={close}>
                <Link to={selected.href}>{selected.actionLabel}</Link>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
