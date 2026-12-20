import { supabase } from "@/shared/supabase/client";

// The rent tables are not in the generated Supabase types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export type RentSettings = { targetAssetId: string; autoCredit: boolean };

export type PendingRent = {
  id: string;
  propertyId: string;
  propertyName: string;
  dueDate: string;
  amount: number;
  currency: string;
  cardName: string;
  cardCurrency: string;
};

export async function getRentSettings(propertyId: string): Promise<RentSettings | null> {
  const { data, error } = await db
    .from("rent_settings")
    .select("target_asset_id,auto_credit")
    .eq("property_id", propertyId)
    .maybeSingle();
  if (error) throw error;
  return data ? { targetAssetId: data.target_asset_id, autoCredit: !!data.auto_credit } : null;
}

/** Chooses the card rent is paid to. Starts counting from now, never from the past. */
export async function saveRentSettings(propertyId: string, settings: RentSettings | null) {
  if (!settings) {
    const { error } = await db.from("rent_settings").delete().eq("property_id", propertyId);
    if (error) throw error;
    return;
  }
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const existing = await getRentSettings(propertyId);
  const row = {
    property_id: propertyId,
    user_id: u.user.id,
    target_asset_id: settings.targetAssetId,
    auto_credit: settings.autoCredit,
  };
  const { error } = existing
    ? await db.from("rent_settings").update(row).eq("property_id", propertyId)
    : await db.from("rent_settings").insert(row);
  if (error) throw error;
}

export async function listPendingRent(): Promise<PendingRent[]> {
  const { data, error } = await db
    .from("rent_receivables")
    .select(
      "id,property_id,due_date,amount,currency,properties(name),assets:target_asset_id(name,currency)",
    )
    .eq("status", "pending")
    .order("due_date");
  if (error) throw error;
  return ((data ?? []) as Array<Record<string, any>>).map((r) => ({
    // eslint-disable-line @typescript-eslint/no-explicit-any
    id: r.id,
    propertyId: r.property_id,
    propertyName: r.properties?.name ?? "",
    dueDate: r.due_date,
    amount: Number(r.amount),
    currency: r.currency,
    cardName: r.assets?.name ?? "",
    cardCurrency: r.assets?.currency ?? r.currency,
  }));
}

export async function confirmRentReceived(id: string, amount?: number) {
  const { error } = await db.rpc("confirm_rent_received", {
    _id: id,
    _amount: amount ?? null,
  });
  if (error) throw error;
}

export async function skipRent(id: string) {
  const { error } = await db.rpc("skip_rent_receivable", { _id: id });
  if (error) throw error;
}

/** Rent already credited to cards, for growth: it is a top-up of the card, not new earnings. */
export async function listCreditedRent(): Promise<
  Array<{ assetId: string; date: string; amount: number }>
> {
  const { data, error } = await db
    .from("rent_receivables")
    .select("target_asset_id,received_on,credited_amount")
    .eq("status", "received");
  if (error) return [];
  return (
    (data ?? []) as Array<{ target_asset_id: string; received_on: string; credited_amount: number }>
  ).map((r) => ({
    assetId: r.target_asset_id,
    date: r.received_on,
    amount: Number(r.credited_amount),
  }));
}
