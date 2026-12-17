import { useCallback } from "react";
import { formatMoney, formatSignedMoney } from "@/shared/lib/format";
import { HIDDEN_AMOUNT, useHideBalances } from "./use-hide-balances";

/** `formatMoney` for places that need plain text (chart labels, sentences). Honours the eye toggle. */
export function useMoneyFormat() {
  const { hidden } = useHideBalances();
  const money = useCallback(
    (
      value: number,
      currency = "USD",
      locale = "en-US",
      opts: Intl.NumberFormatOptions = {},
    ): string => (hidden ? HIDDEN_AMOUNT : formatMoney(value, currency, locale, opts)),
    [hidden],
  );
  const signed = useCallback(
    (value: number, currency = "USD", locale = "en-US"): string =>
      hidden ? HIDDEN_AMOUNT : formatSignedMoney(value, currency, locale),
    [hidden],
  );
  return { hidden, money, signed };
}
