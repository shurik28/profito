export type CryptoClass = "bitcoin" | "stable" | "altcoin";
export type EarnKind = "flexible" | "locked" | "staking" | "other";

export const CRYPTO_CLASSES: CryptoClass[] = ["bitcoin", "stable", "altcoin"];
export const EARN_KINDS: EarnKind[] = ["flexible", "locked", "staking", "other"];

const STABLECOINS = new Set([
  "USDT",
  "USDC",
  "DAI",
  "FDUSD",
  "TUSD",
  "USDE",
  "PYUSD",
  "USDP",
  "BUSD",
  "EURC",
  "USDS",
  "GUSD",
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

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Rough interest earned between two dates (simple interest, for orientation only). Exchanges do
 * not share real payouts with us, so this is an estimate from the amount and the yearly rate.
 */
export function earnedBetween(value: number | null, apyPct: number, from: Date, to: Date): number {
  if (value == null || !(apyPct > 0) || to <= from) return 0;
  return (value * apyPct * ((to.getTime() - from.getTime()) / DAY_MS)) / 100 / 365;
}

/** Estimated interest from the start of this month (or the start of the plan, if later) to now. */
export function earnedThisMonth(
  value: number | null,
  apyPct: number,
  startDate: string | null,
  now: Date,
): number {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const start = startDate ? new Date(`${startDate}T00:00:00`) : monthStart;
  return earnedBetween(value, apyPct, start > monthStart ? start : monthStart, now);
}

/** Estimated interest since the plan started. */
export function earnedSinceStart(
  value: number | null,
  apyPct: number,
  startDate: string | null,
  now: Date,
): number {
  return startDate ? earnedBetween(value, apyPct, new Date(`${startDate}T00:00:00`), now) : 0;
}

export type CoinEntry = {
  id: string;
  name: string;
  symbol: string | null;
  quantity: number | null;
  cryptoClass: CryptoClass | null;
  source: string | null;
};

export type CoinGroup<T extends CoinEntry> = {
  /** The ticker, or the name when there is no ticker. */
  key: string;
  symbol: string | null;
  name: string;
  cryptoClass: CryptoClass;
  quantity: number;
  /** One entry per exchange or wallet, largest first. */
  entries: T[];
};

/**
 * One row per coin: the same coin on several exchanges is shown together, while each exchange
 * stays its own record underneath (own rate, own Earn, own trades).
 */
export function groupCoins<T extends CoinEntry>(
  items: T[],
  valueOf: (item: T) => number,
): CoinGroup<T>[] {
  const groups = new Map<string, CoinGroup<T>>();
  for (const item of items) {
    const symbol = item.symbol?.trim().toUpperCase() || null;
    const key = symbol ?? item.name.trim().toLowerCase();
    const g = groups.get(key);
    if (g) {
      g.entries.push(item);
      g.quantity += item.quantity ?? 0;
    } else {
      groups.set(key, {
        key,
        symbol,
        name: item.name,
        cryptoClass: item.cryptoClass ?? suggestCryptoClass(symbol),
        quantity: item.quantity ?? 0,
        entries: [item],
      });
    }
  }
  const total = (g: CoinGroup<T>) => g.entries.reduce((s, x) => s + valueOf(x), 0);
  for (const g of groups.values()) g.entries.sort((a, b) => valueOf(b) - valueOf(a));
  return [...groups.values()].sort((a, b) => total(b) - total(a));
}
