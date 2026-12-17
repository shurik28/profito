import { useQueries } from "@tanstack/react-query";
import { getExchangeRate } from "@/features/properties/services/rates";
import { useDisplayCurrency } from "./use-display-currency";
import { useMoneyFormat } from "./use-money-format";

/**
 * Amounts stored in their own currency (for example UAH added through the agent) shown in the
 * currency the person chose. While a rate is loading the amount stays in its own currency, so a
 * number is never labelled with the wrong currency.
 */
export function useDisplayMoney(currencies: Array<string | null | undefined>) {
  const { currency: wanted } = useDisplayCurrency();
  const { money } = useMoneyFormat();
  const list = [...new Set(currencies.filter((c): c is string => !!c).map((c) => c.toUpperCase()))];
  const queries = useQueries({
    queries: list.map((from) => ({
      queryKey: ["fx", from, wanted],
      queryFn: () => getExchangeRate(from, wanted),
      enabled: from !== wanted,
      staleTime: 60 * 60 * 1000,
      retry: 1,
    })),
  });
  const rates = new Map<string, number>(list.map((c, i) => [c, queries[i]?.data ?? NaN]));

  /** The amount in the chosen currency, or null while its rate is not known. */
  const convert = (value: number, from: string): number | null => {
    const f = from.toUpperCase();
    if (f === wanted) return value;
    const r = rates.get(f);
    return r != null && Number.isFinite(r) ? value * r : null;
  };

  const format = (value: number, from: string, locale = "en-US") => {
    const v = convert(value, from);
    return v == null ? money(value, from, locale) : money(v, wanted, locale);
  };

  return { format, convert, wanted };
}
