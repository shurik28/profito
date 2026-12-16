import { describe, expect, it } from "vitest";
import { en } from "./en";
import { is } from "./is";
import { uk } from "./uk";

const placeholders = (s: string) => (s.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(",");

describe("translations", () => {
  it("Ukrainian has every English key", () => {
    const missing = Object.keys(en).filter((k) => !(k in uk));
    expect(missing).toEqual([]);
  });
  it("has no empty strings", () => {
    for (const [name, dict] of [["en", en], ["uk", uk], ["is", is]] as const) {
      const empty = Object.entries(dict).filter(([, v]) => !String(v).trim()).map(([k]) => k);
      expect({ name, empty }).toEqual({ name, empty: [] });
    }
  });
  it("keeps the same {placeholders} in every language", () => {
    const bad: string[] = [];
    for (const [name, dict] of [["uk", uk], ["is", is]] as const) {
      for (const [k, v] of Object.entries(dict)) {
        if (k in en && placeholders(String(v)) !== placeholders(en[k as keyof typeof en])) bad.push(`${name}:${k}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("has no keys that exist only in another language", () => {
    const extraUk = Object.keys(uk).filter((k) => !(k in en));
    const extraIs = Object.keys(is).filter((k) => !(k in en));
    expect({ extraUk, extraIs }).toEqual({ extraUk: [], extraIs: [] });
  });
});
