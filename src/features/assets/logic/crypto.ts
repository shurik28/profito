export type CryptoClass = "major" | "stablecoin" | "alt" | "other";
export type EarnKind = "staking" | "lending" | "liquidity" | "savings";

export const CRYPTO_CLASSES: CryptoClass[] = ["major", "stablecoin", "alt", "other"];
export const EARN_KINDS: EarnKind[] = ["staking", "lending", "liquidity", "savings"];

const STABLECOINS = new Set([
  "USDT", "USDC", "DAI", "FDUSD", "TUSD", "USDE", "PYUSD", "USDP", "BUSD", "EURC", "USDS", "GUSD",
]);
const MAJORS = new Set(["BTC", "ETH"]);

/** Suggests a class from the ticker so people rarely need to choose it themselves. */
export function suggestCryptoClass(symbol: string | null | undefined): CryptoClass {
  const s = (symbol ?? "").trim().toUpperCase();
  if (!s) return "other";
  if (STABLECOINS.has(s)) return "stablecoin";
  if (MAJORS.has(s)) return "major";
  return "alt";
}

/** Rough yearly earnings in the same currency as the value. Simple interest, for orientation only. */
export function estimateYearlyEarnings(value: number | null, apyPct: number): number {
  return value == null ? 0 : (value * apyPct) / 100;
}
