import { carriedValue, type Flow, type ValuePoint } from "./growth";

const ts = (d: string) => Date.parse(d.slice(0, 10) + "T00:00:00Z");
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** `count` evenly spaced ISO dates from `from` to `to`, both included. */
export function sampleDates(from: string, to: string, count = 12): string[] {
  const a = ts(from);
  const b = ts(to);
  if (b <= a || count < 2) return [to];
  const step = (b - a) / (count - 1);
  const out = Array.from({ length: count }, (_, i) => iso(Math.round(a + step * i)));
  out[out.length - 1] = to;
  return [...new Set(out)];
}

export type SeriesAsset = {
  category: string;
  /** Multiplier to the base currency. */
  rate: number;
  values: ValuePoint[];
  flows: Flow[];
};

export type SeriesPoint = { date: string; total: number; byCategory: Record<string, number> };

/** Portfolio value on each date: every asset at its latest known value, in the base currency. */
export function portfolioSeries(assets: SeriesAsset[], dates: string[]): SeriesPoint[] {
  return dates.map((date) => {
    const byCategory: Record<string, number> = {};
    let total = 0;
    for (const a of assets) {
      const v = carriedValue(a.values, a.flows, date) * a.rate;
      byCategory[a.category] = (byCategory[a.category] ?? 0) + v;
      total += v;
    }
    return { date, total, byCategory };
  });
}

/** Earliest date any asset has a value or money put in, or null when there is none. */
export function firstActivity(assets: Pick<SeriesAsset, "values" | "flows">[]): string | null {
  const dates = assets.flatMap((a) => [
    ...a.values.map((v) => v.date),
    ...a.flows.map((f) => f.date),
  ]);
  if (dates.length === 0) return null;
  return dates.map((d) => d.slice(0, 10)).sort()[0];
}
