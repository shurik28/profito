// Own password protection (used instead of Supabase's paid "leaked password" feature).
// A password is checked against the public Have I Been Pwned list with k-anonymity:
// only the first 5 characters of its SHA-1 hash leave the browser, never the password.

export const MIN_PASSWORD_LENGTH = 10;

async function sha1Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/** true = found in known leaks, false = not found, null = the check could not run. */
export async function isPasswordLeaked(password: string): Promise<boolean | null> {
  try {
    const hash = await sha1Hex(password);
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const body = await res.text();
    return body.split("\n").some((line) => {
      const [s, count] = line.trim().split(":");
      return s === suffix && Number(count) > 0;
    });
  } catch {
    return null;
  }
}

export type PasswordProblem = "short" | "leaked" | null;

/** Rules for a new password. If the leak service is unreachable the password is not blocked. */
export async function checkNewPassword(password: string): Promise<PasswordProblem> {
  if (password.length < MIN_PASSWORD_LENGTH) return "short";
  return (await isPasswordLeaked(password)) === true ? "leaked" : null;
}
