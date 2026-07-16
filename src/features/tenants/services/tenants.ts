import { updateProperty, getProperty } from "@/features/properties/services/properties";
import { supabase } from "@/shared/supabase/client";

export type Tenant = {
  id: string;
  user_id: string;
  name: string;
  email: string | null;
  phone?: string | null;
  property_id?: string | null;
  status: "active" | "upcoming" | "archived";
  lease_start: string | null;
  lease_end: string | null;
  rent_amount: number | null;
  security_deposit: number | null;
  payment_date: number | null;
  payment_method: string | null;
  other_payments: string | null;
  documents?: { path: string; name: string }[];
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type TenantInsert = Omit<Tenant, "id" | "user_id" | "created_at" | "updated_at">;

export type Lease = {
  id: string;
  property_id: string;
  tenant_id: string;
  user_id: string;
  start_date: string;
  end_date: string | null;
  rent_amount: number;
  currency: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type LeaseInsert = Omit<Lease, "id" | "user_id" | "created_at" | "updated_at">;

export async function listTenants(): Promise<Tenant[]> {
  const { data, error } = await supabase.from("tenants").select("*").order("name");
  if (error) throw error;
  return data as unknown as Tenant[];
}

export async function listTenantsByProperty(propertyId: string): Promise<Tenant[]> {
  const { data, error } = await supabase
    .from("tenants")
    .select("*")
    .eq("property_id", propertyId)
    .order("name");
  if (error) throw error;
  return data as unknown as Tenant[];
}

export async function getTenant(id: string): Promise<Tenant | null> {
  const { data, error } = await supabase.from("tenants").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as unknown as Tenant | null;
}

export async function createTenant(input: TenantInsert): Promise<Tenant> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("tenants")
    .insert({ ...input, user_id: u.user.id })
    .select()
    .single();

  if (error) throw error;
  return data as unknown as Tenant;
}

export async function updateTenant(id: string, input: Partial<TenantInsert>): Promise<Tenant> {
  const { data, error } = await supabase
    .from("tenants")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data as unknown as Tenant;
}

export async function deleteTenant(id: string): Promise<void> {
  const { error } = await supabase.from("tenants").delete().eq("id", id);
  if (error) throw error;
  // we don't have propertyId here easily, but we can get it before delete
}

export async function listLeases(propertyId?: string): Promise<Lease[]> {
  let query = supabase.from("leases").select("*").order("start_date", { ascending: false });
  if (propertyId) {
    query = query.eq("property_id", propertyId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function createLease(input: LeaseInsert): Promise<Lease> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("leases")
    .insert({ ...input, user_id: u.user.id })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Helper to sync property's rental_start_date to the earliest tenant's lease_start
async function syncPropertyRentalStart(propertyId: string) {
  const { data: tenants } = await supabase
    .from("tenants")
    .select("lease_start")
    .eq("property_id", propertyId);
  if (!tenants || tenants.length === 0) return;
  const validDates = tenants
    .map((t) => t.lease_start)
    .filter((d): d is string => !!d)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  if (validDates.length > 0) {
    const earliest = validDates[0];
    const property = await getProperty(propertyId);
    if (property && property.rental_start_date !== earliest) {
      await updateProperty(propertyId, { rental_start_date: earliest });
    }
  }
}
