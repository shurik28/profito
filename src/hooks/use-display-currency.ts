import { useCallback, useEffect, useState } from "react";

export type DisplayCurrency = "USD" | "EUR" | "ISK";
export const DISPLAY_CURRENCIES: DisplayCurrency[] = ["USD", "EUR", "ISK"];

const KEY = "profito.displayCurrency";
const EVENT = "profito:displayCurrency";

function readStored(): DisplayCurrency | null {
  const stored = window.localStorage.getItem(KEY);
  return stored === "USD" || stored === "EUR" || stored === "ISK" ? stored : null;
}

/**
 * UI-only preference for the currency the user wants amounts shown in.
 * Base currency stays USD; the rate conversion is owned by the data layer
 * (see the currency plan), so this hook only remembers the choice.
 */
export function useDisplayCurrency() {
  const [currency, setCurrencyState] = useState<DisplayCurrency>("USD");

  useEffect(() => {
    const sync = () => {
      const stored = readStored();
      if (stored) setCurrencyState(stored);
    };
    sync();
    // Keep every component using this hook (switcher, history, ...) on the same value.
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  const setCurrency = useCallback((c: DisplayCurrency) => {
    setCurrencyState(c);
    window.localStorage.setItem(KEY, c);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { currency, setCurrency };
}
