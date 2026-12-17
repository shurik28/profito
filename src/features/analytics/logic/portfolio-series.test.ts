import { describe, expect, it } from "vitest";
import { firstActivity, portfolioSeries, sampleDates } from "./portfolio-series";

describe("sampleDates", () => {
  it("includes both ends and is ordered", () => {
    const d = sampleDates("2026-01-01", "2026-12-31", 12);
    expect(d[0]).toBe("2026-01-01");
    expect(d[d.length - 1]).toBe("2026-12-31");
    expect([...d].sort()).toEqual(d);
  });
  it("returns just the end for an empty span", () => {
    expect(sampleDates("2026-05-01", "2026-05-01")).toEqual(["2026-05-01"]);
  });
});

describe("portfolioSeries", () => {
  it("sums assets in base currency and carries values forward", () => {
    const s = portfolioSeries(
      [
        { category: "a", rate: 1, values: [{ date: "2026-01-01", value: 100 }], flows: [] },
        { category: "b", rate: 2, values: [{ date: "2026-03-01", value: 50 }], flows: [] },
      ],
      ["2026-02-01", "2026-04-01"],
    );
    expect(s[0].total).toBe(100);
    expect(s[1].total).toBe(200);
    expect(s[1].byCategory).toEqual({ a: 100, b: 100 });
  });
  it("uses money put in before the first valuation", () => {
    const s = portfolioSeries(
      [{ category: "a", rate: 1, values: [], flows: [{ date: "2026-01-01", amount: 70 }] }],
      ["2026-02-01"],
    );
    expect(s[0].total).toBe(70);
  });
});

describe("firstActivity", () => {
  it("finds the earliest date", () => {
    expect(
      firstActivity([
        { values: [{ date: "2026-03-01", value: 1 }], flows: [] },
        { values: [], flows: [{ date: "2025-12-01", amount: 1 }] },
      ]),
    ).toBe("2025-12-01");
    expect(firstActivity([])).toBeNull();
  });
});
