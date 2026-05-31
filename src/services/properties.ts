import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

// Base row from generated types (may not yet include new columns until the
// types regenerate). Extend locally so the rest of the app gets the full shape.
type BaseProperty = Database["public"]["Tables"]["properties"]["Row"];
type BaseInsert = Database["public"]["Tables"]["properties"]["Insert"];

export type RenovationLevel = "needs_renovation" | "basic" | "modern" | "premium";
export type PropertyType = "apartment" | "house" | "studio" | "commercial" | "land" | "other";
export type UsageStatus = "rented" | "vacant" | "personal" | "renovating" | "not_ready";

export const USAGE_STATUS_LABELS: Record<UsageStatus, string> = {
  rented: "Rented",
  vacant: "Vacant",
  personal: "Personal use",
  renovating: "Under renovation",
  not_ready: "Not ready yet",
};

export type RentalPeriod = {
  id: string;
  amount: number;
  startDate: string;
  endDate: string | null;
};

export type PropertyExtras = {
  property_type: PropertyType | null;
  country: string | null;
  city: string | null;
  area_sqm: number | null;
  rooms: number | null;
  renovation_level: RenovationLevel | null;
  furnished: boolean | null;
  purchase_date: string | null;
  estimated_value: number | null;
  estimated_monthly_rent: number | null;
  usage_status: UsageStatus | null;
  photos: string[];
  rental_start_date: string | null;
  rental_periods: RentalPeriod[];
};

export type Property = BaseProperty & PropertyExtras;
export type PropertyInsert = BaseInsert & Partial<PropertyExtras>;
export const MAX_PROPERTY_PHOTO_BYTES = 1024 * 1024;

export function mapProperty(row: any): Property {
  if (!row) return row;
  let rental_start_date: string | null = null;
  let rental_periods: RentalPeriod[] = [];
  try {
    const meta = typeof row.metadata === "string" ? JSON.parse(row.metadata) : row.metadata;
    if (meta && typeof meta === "object") {
      rental_start_date = meta.rental_start_date ?? null;
      rental_periods = meta.rentPeriods ?? meta.rental_periods ?? [];
    }
  } catch {
    // ignore
  }
  return {
    ...row,
    rental_start_date,
    rental_periods,
  };
}

export async function listProperties(): Promise<Property[]> {
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapProperty);
}

export async function getProperty(id: string): Promise<Property | null> {
  const { data, error } = await supabase.from("properties").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? mapProperty(data) : null;
}

export async function createProperty(input: Omit<PropertyInsert, "user_id">) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  
  const payload: Record<string, any> = { ...input, user_id: u.user.id };
  
  // Default estimated_value to purchase_price when not provided.
  if (payload.estimated_value == null && typeof payload.purchase_price === "number") {
    payload.estimated_value = payload.purchase_price;
  }

  // Extract rental history fields to save in metadata
  const { rental_start_date, rental_periods, ...rest } = payload;
  
  let meta: Record<string, any> = {};
  try {
    meta = typeof rest.metadata === "string" 
      ? JSON.parse(rest.metadata || "{}") 
      : (rest.metadata || {});
  } catch {
    meta = {};
  }

  if (rental_start_date !== undefined) meta.rental_start_date = rental_start_date;
  if (rental_periods !== undefined) meta.rentPeriods = rental_periods;
  
  rest.metadata = meta;

  const { data, error } = await supabase
    .from("properties")
    .insert(rest as never)
    .select()
    .single();
  if (error) throw error;
  return mapProperty(data);
}

export async function updateProperty(id: string, patch: Partial<PropertyInsert>) {
  const payload: Record<string, any> = { ...patch };

  // Extract rental history fields to save in metadata
  const { rental_start_date, rental_periods, ...rest } = payload;

  if (rental_start_date !== undefined || rental_periods !== undefined) {
    // We need to fetch the existing property metadata first to merge it
    const existing = await getProperty(id);
    let meta: Record<string, any> = {};
    if (existing) {
      try {
        meta = typeof existing.metadata === "string" 
          ? JSON.parse(existing.metadata || "{}") 
          : (existing.metadata || {});
      } catch {
        meta = {};
      }
    }
    
    if (rental_start_date !== undefined) meta.rental_start_date = rental_start_date;
    if (rental_periods !== undefined) meta.rentPeriods = rental_periods;
    
    rest.metadata = meta;
  }

  const { data, error } = await supabase
    .from("properties")
    .update(rest as never)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return mapProperty(data);
}


export async function deleteProperty(id: string) {
  const { error } = await supabase.from("properties").delete().eq("id", id);
  if (error) throw error;
}

function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback for non-secure contexts (HTTP on non-localhost IPs)
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function uploadPropertyPhoto(file: File): Promise<string> {
  if (file.size > MAX_PROPERTY_PHOTO_BYTES) {
    throw new Error("Each property photo must be 1 MB or smaller");
  }
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `${u.user.id}/${generateUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("property-photos")
    .upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return path;
}

/**
 * Upload many photos and append them to a property's gallery.
 * Updates `photos[]` and sets `photo_url` (cover) to the first photo when empty.
 */
export async function addPhotosToProperty(propertyId: string, files: File[]): Promise<Property> {
  const current = await getProperty(propertyId);
  if (!current) throw new Error("Property not found");
  const uploaded = await Promise.all(files.map((f) => uploadPropertyPhoto(f)));
  const photos = [...(current.photos ?? []), ...uploaded];
  const patch: Partial<PropertyInsert> = { photos };
  if (!current.photo_url && uploaded[0]) patch.photo_url = uploaded[0];
  return updateProperty(propertyId, patch);
}

export async function removePhotoFromProperty(
  propertyId: string,
  photoPath: string,
): Promise<Property> {
  const current = await getProperty(propertyId);
  if (!current) throw new Error("Property not found");
  const photos = (current.photos ?? []).filter((p) => p !== photoPath);
  const patch: Partial<PropertyInsert> = { photos };
  if (current.photo_url === photoPath) {
    patch.photo_url = photos[0] ?? null;
  }
  // Best-effort delete from storage (skip external URLs).
  if (!/^https?:\/\//i.test(photoPath)) {
    await supabase.storage
      .from("property-photos")
      .remove([photoPath])
      .catch(() => {});
  }
  return updateProperty(propertyId, patch);
}

/**
 * Resolve a stored photo reference into a displayable URL.
 * - http(s) URLs (e.g. demo data, external) are returned as-is.
 * - Anything else is treated as a private storage path and signed.
 */
export async function resolvePhotoUrl(value: string | null | undefined): Promise<string | null> {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const { data, error } = await supabase.storage
    .from("property-photos")
    .createSignedUrl(value, 60 * 60); // 1 hour
  if (error) return null;
  return data.signedUrl;
}
