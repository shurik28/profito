import { useCallback } from "react";
import type { Reminder } from "@/shared/contracts";
import type { AppNotification } from "@/features/notifications/types";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useFx } from "@/hooks/use-fx";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { useTranslation } from "@/shared/i18n";
import { reminderAmount } from "../logic/reminders";
import { useGoals } from "./use-goals";

/**
 * Turns a due reminder that belongs to a goal into a notification. Returns null when nothing
 * is needed any more (goal paused, archived, reached or this month's plan already covered).
 */
export function useGoalNotification(): (r: Reminder) => AppNotification | null {
  const { t, bcp47 } = useTranslation();
  const { data } = useGoals();
  const { currency, convert } = useFx();
  const { currency: wanted } = useDisplayCurrency();
  const { money } = useMoneyFormat();

  return useCallback(
    (r: Reminder) => {
      const g = data?.find((x) => x.id === r.source_id);
      // Without the goal or the exchange rate the text would be wrong, so wait.
      if (!g || currency !== wanted) return null;
      const left = reminderAmount(g);
      if (left <= 0) return null;
      const fmt = (usd: number) => money(convert(usd), currency, bcp47);
      return {
        id: r.id,
        reminder: r,
        title: t("planning.reminder.title", { name: g.name }),
        body: t("planning.reminder.body", {
          name: g.name,
          planned: fmt(g.monthly_contribution),
          done: fmt(g.saved_this_month),
          left: fmt(left),
          saved: fmt(g.saved),
          target: fmt(g.target_amount),
        }),
        href: "/planning",
        actionLabel: t("planning.reminder.open"),
      };
    },
    [data, currency, wanted, convert, money, bcp47, t],
  );
}
