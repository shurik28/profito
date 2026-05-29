export function formatMoney(
  value: number,
  currency = "USD",
  locale = "en-US",
  opts: Intl.NumberFormatOptions = {},
) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 0,
      ...opts,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(0)}`;
  }
}

export function formatPercent(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

export function formatSignedMoney(value: number, currency = "USD", locale = "en-US") {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${formatMoney(Math.abs(value), currency, locale)}`;
}

export function shortMonth(date: Date, locale = "en-US") {
  return new Intl.DateTimeFormat(locale, { month: "short" }).format(date);
}
