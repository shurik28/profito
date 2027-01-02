import { useMemo } from "react";
import type { AppNotification } from "@/features/notifications/types";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useFx } from "@/hooks/use-fx";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { useTranslation } from "@/shared/i18n";
import { reminderAmount } from "../logic/reminders";
import { useGoals } from "./use-goals";

/** Notification provider: one reminder per active goal whose monthly plan is not covered yet. */
export function useGoalReminders(): AppNotification[] {
  const { t, bcp47 } = useTranslation();
  const { data } = useGoals();
  const { currency, convert } = useFx();
  const { currency: wanted } = useDisplayCurrency();
  const { money } = useMoneyFormat();
  const month = new Date().toISOString().slice(0, 7);

  return useMemo(() => {
    // Without the rate the amount would be shown in the wrong currency, so wait for it.
    if (!data || currency !== wanted) return [];
    const fmt = (usd: number) => money(convert(usd), currency, bcp47);
    return data.flatMap((g) => {
      const left = reminderAmount(g);
      if (left <= 0) return [];
      return [
        {
          id: `goal-${g.id}-${month}`,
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
        },
      ];
    });
  }, [data, currency, wanted, convert, money, bcp47, t, month]);
}
