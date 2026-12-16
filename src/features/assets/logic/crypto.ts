export type CryptoClass = "bitcoin" | "stable" | "altcoin";
export type EarnKind = "flexible" | "locked" | "staking" | "other";

export const CRYPTO_CLASSES: CryptoClass[] = ["bitcoin", "stable", "altcoin"];
export const EARN_KINDS: EarnKind[] = ["flexible", "locked", "staking", "other"];

const STABLECOINS = new Set([
  "USDT", "USDC", "DAI", "FDUSD", "TUSD", "USDE", "PYUSD", "USDP", "BUSD", "EURC", "USDS", "GUSD",
]);

/** Suggests a class from the ticker so people rarely need to choose it themselves. */
export function suggestCryptoClass(symbol: string | null | undefined): CryptoClass {
  const s = (symbol ?? "").trim().toUpperCase();
  if (s === "BTC" || s === "WBTC") return "bitcoin";
  if (STABLECOINS.has(s)) return "stable";
  return "altcoin";
}

/** Rough yearly earnings in the same currency as the value. Simple interest, for orientation only. */
export function estimateYearlyEarnings(value: number | null, apyPct: number): number {
  return value == null ? 0 : (value * apyPct) / 100;
}
