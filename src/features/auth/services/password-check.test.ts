import { afterEach, describe, expect, it, vi } from "vitest";

import { checkNewPassword, isPasswordLeaked } from "./password-check";

// SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
const range = (lines: string) => ({ ok: true, text: async () => lines }) as Response;

afterEach(() => vi.unstubAllGlobals());

describe("isPasswordLeaked", () => {
  it("sends only the 5-character hash prefix", async () => {
    const fetchMock = vi.fn().mockResolvedValue(range("0000000000000000000000000000000000A:1"));
    vi.stubGlobal("fetch", fetchMock);
    await isPasswordLeaked("password");
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.pwnedpasswords.com/range/5BAA6");
  });

  it("finds a leaked password by its hash suffix", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(range("1E4C9B93F3F0682250B6CF8331B7EE68FD8:9545824\r\nAAA:2")),
    );
    expect(await isPasswordLeaked("password")).toBe(true);
  });

  it("ignores padding rows with a zero count", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(range("1E4C9B93F3F0682250B6CF8331B7EE68FD8:0")),
    );
    expect(await isPasswordLeaked("password")).toBe(false);
  });

  it("returns null when the service is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await isPasswordLeaked("password")).toBeNull();
  });
});

describe("checkNewPassword", () => {
  it("rejects short passwords without calling the service", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await checkNewPassword("short")).toBe("short");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not block when the leak check cannot run", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await checkNewPassword("a-long-enough-pass")).toBeNull();
  });
});
