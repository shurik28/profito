import { useMemo } from "react";
import { useGoalNotification } from "@/features/planning/hooks/use-goal-notification";
import { useTranslation } from "@/shared/i18n";
import { isDue } from "../logic/schedule";
import type { AppNotification } from "../types";
import { useReminderMutations, useReminders } from "./use-reminders";

/**
 * All notifications of the app: due reminders from the shared `reminders` table. A section
 * that owns reminders (goals today) decides how its text looks and whether it is still needed.
 */
export function useNotifications() {
  const { t } = useTranslation();
  const { data } = useReminders();
  const fromGoal = useGoalNotification();
  const { read, snooze } = useReminderMutations();

  const items = useMemo(() => {
    const today = new Date();
    return (data ?? []).flatMap<AppNotification>((r) => {
      if (!isDue(r, today)) return [];
      if (r.source === "goal") {
        const n = fromGoal(r);
        return n ? [n] : [];
      }
      return [
        {
          id: r.id,
          reminder: r,
          title: r.title,
          body: r.body?.trim() || r.title,
          href: null,
          actionLabel: "",
        },
      ];
    });
  }, [data, fromGoal, t]);

  // Custom reminders that are not due yet, so they can still be opened and changed.
  const upcoming = useMemo(() => {
    const today = new Date();
    return (data ?? []).filter((r) => r.source === "custom" && !isDue(r, today));
  }, [data]);

  return {
    items,
    upcoming,
    markRead: (n: AppNotification) => read.mutate(n.reminder),
    snooze: (n: AppNotification) => snooze.mutate(n.id),
  };
}
