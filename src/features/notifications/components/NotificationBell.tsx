import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Reminder } from "@/shared/contracts";
import { useTranslation } from "@/shared/i18n";
import { formatDate } from "@/shared/i18n/utils";
import { useNotifications } from "../hooks/use-notifications";
import type { AppNotification } from "../types";
import { ReminderDialog } from "./ReminderDialog";

/** The one bell of the app: the list shows short titles, a tap opens the full text. */
export function NotificationBell() {
  const { t, locale } = useTranslation();
  const { items, upcoming, markRead, snooze } = useNotifications();
  const [listOpen, setListOpen] = useState(false);
  const [selected, setSelected] = useState<AppNotification | null>(null);
  const [editor, setEditor] = useState<{ open: boolean; reminder: Reminder | null }>({
    open: false,
    reminder: null,
  });

  const open = (n: AppNotification) => {
    setListOpen(false);
    setSelected(n);
  };
  const close = () => setSelected(null);
  const openEditor = (reminder: Reminder | null) => {
    setListOpen(false);
    setSelected(null);
    setEditor({ open: true, reminder });
  };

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
          <div className="flex items-center justify-between px-2 pt-1 pb-2">
            <p className="text-sm font-semibold">{t("notifications.title")}</p>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 rounded-xl"
              onClick={() => openEditor(null)}
            >
              <Plus className="mr-1 size-4" /> {t("reminder.new")}
            </Button>
          </div>
          {items.length === 0 ? (
            <p className="px-2 pb-2 text-sm text-muted-foreground">{t("notifications.empty")}</p>
          ) : (
            <div className="max-h-[50dvh] space-y-1 overflow-y-auto">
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
          {upcoming.length > 0 && (
            <div className="space-y-1 pt-2">
              <p className="px-2 text-xs font-medium text-muted-foreground">
                {t("notifications.upcoming")}
              </p>
              {upcoming.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => openEditor(r)}
                  className="flex w-full items-center gap-2 rounded-2xl p-2 text-left text-sm transition-colors hover:bg-muted"
                >
                  <span className="min-w-0 flex-1 truncate">{r.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDate(r.due_on, locale)}
                  </span>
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
          <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
            {selected?.body}
          </p>
          <DialogFooter className="gap-2 sm:gap-2">
            {selected?.reminder.source === "custom" && (
              <Button variant="ghost" onClick={() => openEditor(selected.reminder)}>
                {t("reminder.configure")}
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => {
                if (selected) snooze(selected);
                close();
              }}
            >
              {t("notifications.later")}
            </Button>
            <Button
              variant={selected?.href ? "secondary" : "default"}
              onClick={() => {
                if (selected) markRead(selected);
                close();
              }}
            >
              {t("notifications.read")}
            </Button>
            {selected?.href && (
              <Button asChild onClick={close}>
                <Link to={selected.href}>{selected.actionLabel}</Link>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReminderDialog
        open={editor.open}
        reminder={editor.reminder}
        onOpenChange={(open) => setEditor((e) => ({ ...e, open }))}
      />
    </>
  );
}
