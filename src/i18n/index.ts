// Lightweight typed i18n. Default English, Ukrainian-ready scaffold.
// No runtime library — flat key/value dictionaries keep the bundle minimal.

import { en } from "./en";
import { uk } from "./uk";

export type Locale = "en" | "uk";

const dictionaries: Record<Locale, Record<string, string>> = { en, uk };

export type TranslationKey = keyof typeof en;

let currentLocale: Locale = "en";
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  const stored = window.localStorage.getItem("profito.locale");
  if (stored === "en" || stored === "uk") currentLocale = stored;
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale) {
  currentLocale = locale;
  if (typeof window !== "undefined") {
    window.localStorage.setItem("profito.locale", locale);
  }
  listeners.forEach((l) => l());
}

export function subscribeLocale(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function t(key: TranslationKey, vars?: Record<string, string | number>): string {
  const dict = dictionaries[currentLocale];
  let value = dict[key] ?? dictionaries.en[key] ?? String(key);
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replaceAll(`{${k}}`, String(v));
    }
  }
  return value;
}

import { useSyncExternalStore } from "react";

export function useTranslation() {
  const locale = useSyncExternalStore(
    (cb) => subscribeLocale(cb),
    () => currentLocale,
    () => "en" as Locale,
  );
  return { t, locale, setLocale, bcp47: locale === "uk" ? "uk-UA" : "en-US" };
}

export function bcp47For(locale: Locale): string {
  return locale === "uk" ? "uk-UA" : "en-US";
}
