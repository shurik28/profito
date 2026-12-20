import { beforeEach, describe, expect, it, vi } from "vitest";

import { clearPin, hasPin, MAX_ATTEMPTS, setPin, verifyPin } from "./pin-lock";

const store = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

beforeEach(() => {
  store.clear();
  vi.stubGlobal("window", { localStorage });
  vi.useRealTimers();
});

describe("pin lock", () => {
  it("has no PIN until one is set", () => {
    expect(hasPin("u1")).toBe(false);
  });

  it("stores only a hash, never the PIN", async () => {
    await setPin("u1", "1234");
    expect(hasPin("u1")).toBe(true);
    expect(JSON.stringify([...store.values()])).not.toContain("1234");
  });

  it("accepts the right PIN and rejects a wrong one", async () => {
    await setPin("u1", "1234");
    expect((await verifyPin("u1", "1234")).status).toBe("ok");
    expect(await verifyPin("u1", "0000")).toEqual({
      status: "wrong",
      attemptsLeft: MAX_ATTEMPTS - 1,
    });
  });

  it("keeps PINs separate per user", async () => {
    await setPin("u1", "1234");
    expect(hasPin("u2")).toBe(false);
  });

  it("waits 30 seconds after 3 wrong tries", async () => {
    await setPin("u1", "1234");
    for (let i = 0; i < 3; i++) await verifyPin("u1", "0000");
    const result = await verifyPin("u1", "1234");
    expect(result.status).toBe("cooldown");
  });

  it("ends the session on the 5th wrong try", async () => {
    vi.useFakeTimers();
    await setPin("u1", "1234");
    let last = await verifyPin("u1", "0000");
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      vi.advanceTimersByTime(31_000);
      last = await verifyPin("u1", "0000");
    }
    expect(last.status).toBe("too_many");
  });

  it("clears the PIN", async () => {
    await setPin("u1", "1234");
    clearPin("u1");
    expect(hasPin("u1")).toBe(false);
  });
});
