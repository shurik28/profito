import { describe, expect, it, vi } from "vitest";

// The service module creates a Supabase client on import; the rent maths needs none.
vi.mock("@/shared/supabase/client", () => ({ supabase: {} }));

import { getActiveRent, type Property } from "./properties";

const today = new Date().toISOString().slice(0, 10);
const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

function property(extra: Partial<Property>): Property {
  return { rental_periods: [], ...extra } as unknown as Property;
}

describe("getActiveRent", () => {
  it("prefers the rent of the active contract", () => {
    const p = property({
      current_rent: 420,
      rental_periods: [{ id: "a", amount: 380, startDate: "2020-01-01", endDate: null }],
    });
    expect(getActiveRent(p)).toBe(420);
  });
  it("falls back to the rent periods when there is no contract", () => {
    const p = property({
      current_rent: null,
      rental_periods: [{ id: "a", amount: 380, startDate: "2020-01-01", endDate: null }],
    });
    expect(getActiveRent(p)).toBe(380);
  });
  it("uses the period that has started most recently", () => {
    const p = property({
      rental_periods: [
        { id: "a", amount: 380, startDate: "2020-01-01", endDate: null },
        { id: "b", amount: 420, startDate: "2021-01-01", endDate: null },
      ],
    });
    expect(getActiveRent(p)).toBe(420);
  });
  it("ignores periods that have not started or have ended", () => {
    const p = property({
      rental_periods: [
        { id: "past", amount: 100, startDate: "2019-01-01", endDate: "2019-12-31" },
        { id: "future", amount: 999, startDate: daysFromNow(30), endDate: null },
      ],
    });
    expect(getActiveRent(p)).toBe(0);
  });
  it("is 0 with no contract and no periods", () => {
    expect(getActiveRent(property({}))).toBe(0);
  });
  it("counts a period that ends today", () => {
    const p = property({
      rental_periods: [{ id: "a", amount: 500, startDate: "2020-01-01", endDate: today }],
    });
    expect(getActiveRent(p)).toBe(500);
  });
});
