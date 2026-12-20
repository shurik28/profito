import { describe, expect, it } from "vitest";
import { findMergeTarget, type MergeCandidate } from "./merge";

const a = (o: Partial<MergeCandidate>): MergeCandidate => ({
  id: "1",
  name: "x",
  typeKey: "bank_account",
  currency: "USD",
  source: null,
  value: 100,
  ...o,
});

describe("findMergeTarget", () => {
  it("groups cash by currency", () => {
    const list = [a({ id: "c1", typeKey: "cash", currency: "EUR" })];
    expect(findMergeTarget(list, { typeKey: "cash", currency: "EUR", name: "", source: "" })?.id).toBe("c1");
    expect(findMergeTarget(list, { typeKey: "cash", currency: "USD", name: "", source: "" })).toBeNull();
  });
  it("adds to the same bank and currency, ignoring case", () => {
    const list = [a({ id: "b1", name: "Card", source: "Monobank" })];
    expect(findMergeTarget(list, { typeKey: "bank_account", currency: "usd", name: "other", source: " monobank " })?.id).toBe("b1");
  });
  it("keeps different banks or currencies apart", () => {
    const list = [a({ id: "b1", source: "Monobank" })];
    expect(findMergeTarget(list, { typeKey: "bank_account", currency: "USD", name: "", source: "Revolut" })).toBeNull();
    expect(findMergeTarget(list, { typeKey: "bank_account", currency: "EUR", name: "", source: "Monobank" })).toBeNull();
  });
  it("falls back to the name when no bank is given", () => {
    const list = [a({ id: "b1", name: "Revolut" })];
    expect(findMergeTarget(list, { typeKey: "bank_account", currency: "USD", name: "revolut", source: "" })?.id).toBe("b1");
  });
});
