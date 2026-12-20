// A 4-digit PIN that locks the app screen when it is opened. It is a screen lock for this
// device only (stored in this browser, never sent to the server) and does not replace the
// account password. Only a salted PBKDF2 hash is kept.

const ITERATIONS = 210_000;
export const PIN_LENGTH = 4;
export const MAX_ATTEMPTS = 5;
const COOLDOWN_AFTER = 3;
const COOLDOWN_MS = 30_000;

type Stored = { salt: string; hash: string };
type Attempts = { fails: number; until: number };

const pinKey = (userId: string) => `profito.pin.${userId}`;
const attemptsKey = (userId: string) => `profito.pin.attempts.${userId}`;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function derive(pin: string, saltHex: string): Promise<string> {
  const salt = new Uint8Array(saltHex.match(/../g)!.map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function hasPin(userId: string): boolean {
  return read<Stored>(pinKey(userId)) !== null;
}

export async function setPin(userId: string, pin: string): Promise<void> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const stored: Stored = { salt, hash: await derive(pin, salt) };
  window.localStorage.setItem(pinKey(userId), JSON.stringify(stored));
  window.localStorage.removeItem(attemptsKey(userId));
}

export function clearPin(userId: string): void {
  window.localStorage.removeItem(pinKey(userId));
  window.localStorage.removeItem(attemptsKey(userId));
}

export type PinResult =
  | { status: "ok" }
  | { status: "wrong"; attemptsLeft: number }
  | { status: "cooldown"; seconds: number }
  | { status: "too_many" };

/** Checks a PIN. Wrong tries are counted across reloads; the 5th wrong try ends the session. */
export async function verifyPin(userId: string, pin: string): Promise<PinResult> {
  const stored = read<Stored>(pinKey(userId));
  if (!stored) return { status: "ok" };

  const attempts = read<Attempts>(attemptsKey(userId)) ?? { fails: 0, until: 0 };
  const now = Date.now();
  if (attempts.until > now) {
    return { status: "cooldown", seconds: Math.ceil((attempts.until - now) / 1000) };
  }

  if ((await derive(pin, stored.salt)) === stored.hash) {
    window.localStorage.removeItem(attemptsKey(userId));
    return { status: "ok" };
  }

  const fails = attempts.fails + 1;
  if (fails >= MAX_ATTEMPTS) {
    window.localStorage.removeItem(attemptsKey(userId));
    return { status: "too_many" };
  }
  const until = fails >= COOLDOWN_AFTER ? now + COOLDOWN_MS : 0;
  window.localStorage.setItem(attemptsKey(userId), JSON.stringify({ fails, until }));
  return { status: "wrong", attemptsLeft: MAX_ATTEMPTS - fails };
}
