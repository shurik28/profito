import { useQuery } from "@tanstack/react-query";
import { getExchangeRate } from "@/features/properties/services/rates";
import { useDisplayCurrency, type DisplayCurrency } from "./use-display-currency";

/** All stored amounts are in the base currency. */
export const BASE_CURRENCY: DisplayCurrency = "USD";

/**
 * Display-only conversion from the base currency (USD) to the chosen display currency.
 * Stored data is never rewritten. While the rate is loading or unavailable we show the
 * base currency, so a number is never labelled with the wrong currency.
 */
export function useFx() {
  const { currency: wanted } = useDisplayCurrency();
  const { data: rate } = useQuery({
    queryKey: ["fx", BASE_CURRENCY, wanted],
    queryFn: () => getExchangeRate(BASE_CURRENCY, wanted),
    enabled: wanted !== BASE_CURRENCY,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  const ready = wanted === BASE_CURRENCY || typeof rate === "number";
  const currency: DisplayCurrency = ready ? wanted : BASE_CURRENCY;
  const factor = wanted === BASE_CURRENCY ? 1 : (rate ?? 1);
  return { currency, convert: (usd: number) => usd * factor };
}
