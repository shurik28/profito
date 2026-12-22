/** Rules for adding money to something that already exists instead of creating a duplicate. */

export type MergeCandidate = {
  id: string;
  name: string;
  typeKey: string;
  currency: string;
  source: string | null;
  value: number | null;
};

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/**
 * Cash and cards that should collect new amounts in one place:
 * - cash and foreign currency: one asset per currency;
 * - bank accounts (cards) and e-wallets: one asset per bank/service and currency.
 */
export function findMergeTarget(
  existing: MergeCandidate[],
  input: { typeKey: string; currency: string; name: string; source: string },
): MergeCandidate | null {
  const cur = input.currency.toUpperCase();
  const sameKind = existing.filter(
    (a) => a.typeKey === input.typeKey && a.currency.toUpperCase() === cur,
  );
  if (input.typeKey === "cash" || input.typeKey === "foreign_currency") {
    return sameKind[0] ?? null;
  }
  if (input.typeKey === "bank_account" || input.typeKey === "e_wallet") {
    // The bank is what the person typed as "where it is kept", or the name when that is empty.
    const bank = norm(input.source) || norm(input.name);
    if (!bank) return null;
    return sameKind.find((a) => (norm(a.source) || norm(a.name)) === bank) ?? null;
  }
  return null;
}
