/**
 * Formats a number as a currency string according to the specified locale and currency code.
 */
export const formatCurrency = (
  amount: number,
  currency: "ISK" | "EUR",
  locale: string = "en",
): string => {
  // ISK generally does not use decimal places in everyday usage.
  const maximumFractionDigits = currency === "ISK" ? 0 : 2;
  const minimumFractionDigits = currency === "ISK" ? 0 : 2;

  // Use the locale for formatting, but we might want to default to 'is-IS' for ISK
  // if we want native formatting regardless of the UI language, but typically
  // users prefer formatting matching their UI language. We will use the passed UI locale.
  const formattingLocale = locale === "is" ? "is-IS" : locale === "uk" ? "uk-UA" : "en-US";

  return new Intl.NumberFormat(formattingLocale, {
    style: "currency",
    currency,
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(amount);
};

/**
 * Formats a date according to the specified locale.
 */
export const formatDate = (date: Date | string, locale: string = "en"): string => {
  const formattingLocale = locale === "is" ? "is-IS" : locale === "uk" ? "uk-UA" : "en-US";
  const d = new Date(date);

  return new Intl.DateTimeFormat(formattingLocale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
};
