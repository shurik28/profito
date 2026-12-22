// The three crypto tiles: how much, how risky, how much it earns. Values come in already
// converted to one currency, so this stays pure.

import {
  earnedThisMonth,
  estimateYearlyEarnings,
  type CryptoClass,
} from "@/features/assets/logic/crypto";

export type CryptoInsightInput = {
  coins: Array<{ id: string; value: number; cryptoClass: CryptoClass }>;
  earn: Array<{ value: number; apyPct: number; startDate: string | null }>;
};

export type CryptoInsights = {
  total: number;
  /** Share in stablecoins, 0..1. */
  stableShare: number;
  bitcoinShare: number;
  altcoinShare: number;
  earnValue: number;
  /** Share of all crypto that earns interest, 0..1. */
  earnShare: number;
  monthEarned: number;
  yearlyEarned: number;
  /** Average yearly rate across Earn, weighted by value. */
  averageApy: number;
};

export function getCryptoInsights(input: CryptoInsightInput, now: Date): CryptoInsights {
  const total = input.coins.reduce((s, c) => s + c.value, 0);
  const byClass = (cls: CryptoClass) =>
    total > 0
      ? input.coins.filter((c) => c.cryptoClass === cls).reduce((s, c) => s + c.value, 0) / total
      : 0;
  const earnValue = input.earn.reduce((s, e) => s + e.value, 0);
  const yearlyEarned = input.earn.reduce(
    (s, e) => s + estimateYearlyEarnings(e.value, e.apyPct),
    0,
  );
  return {
    total,
    stableShare: byClass("stable"),
    bitcoinShare: byClass("bitcoin"),
    altcoinShare: byClass("altcoin"),
    earnValue,
    earnShare: total > 0 ? Math.min(1, earnValue / total) : 0,
    monthEarned: input.earn.reduce(
      (s, e) => s + earnedThisMonth(e.value, e.apyPct, e.startDate, now),
      0,
    ),
    yearlyEarned,
    averageApy: earnValue > 0 ? (yearlyEarned / earnValue) * 100 : 0,
  };
}
