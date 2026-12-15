import { useCallback, useEffect, useState } from "react";

export type DisplayCurrency = "USD" | "EUR" | "ISK";
export const DISPLAY_CURRENCIES: DisplayCurrency[] = ["USD", "EUR", "ISK"];

const KEY = "profito.displayCurrency";

/**
 * UI-only preference for the currency the user wants amounts shown in.
 * Base currency stays USD; the rate conversion is owned by the data layer
 * (see the currency plan), so this hook only remembers the choice.
 */
export function useDisplayCurrency() {
  const [currency, setCurrencyState] = useState<DisplayCurrency>("USD");

  useEffect(() => {
    const stored = window.localStorage.getItem(KEY);
    if (stored === "USD" || stored === "EUR" || stored === "ISK") setCurrencyState(stored);
  }, []);

  const setCurrency = useCallback((c: DisplayCurrency) => {
    setCurrencyState(c);
    window.localStorage.setItem(KEY, c);
  }, []);

  return { currency, setCurrency };
}
