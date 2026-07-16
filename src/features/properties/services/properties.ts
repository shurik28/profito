import { supabase } from "@/shared/supabase/client";
import type { Database } from "@/shared/supabase/types";
import { createEvent } from "@/features/dashboard/services/events";

// Base row from generated types (may not yet include new columns until the
// types regenerate). Extend locally so the rest of the app gets the full shape.
type BaseProperty = Database["public"]["Tables"]["properties"]["Row"];
type BaseInsert = Database["public"]["Tables"]["properties"]["Insert"];

export type RenovationLevel = "needs_renovation" | "basic" | "modern" | "premium";
export type PropertyType =
  | "apartment"
  | "house"
  | "studio"
  | "commercial"
  | "land"
  | "other"
  | "garage"
  | "office"
  | "warehouse";
export type UsageStatus = "rented" | "vacant" | "personal" | "renovating" | "not_ready";

export const USAGE_STATUS_LABELS: Record<UsageStatus, string> = {
  rented: "В оренді",
  vacant: "Вільний",
  personal: "Особисте використання",
  renovating: "Ремонт",
  not_ready: "Ще не готовий",
};

export type RentalPeriod = {
  id: string;
  amount: number;
  startDate: string;
  endDate: string | null;
};

export type InvestmentStrategy = "rental_income" | "capital_growth" | "both";

export type PropertyValueRecord = {
  id: string;
  value: number;
  effectiveDate: string;
  source?: string;
  notes?: string;
};

export type RegionData = {
  country?: string;
  region?: string;
  city?: string;
};

export type PropertyExtras = {
  property_type: PropertyType | null;
  country: string | null;
  city: string | null;
  area_sqm: number | null;
  rooms: number | null;
  bedrooms: number | null;
  renovation_level: RenovationLevel | null;
  furnished: boolean | null;
  purchase_date: string | null;
  estimated_value: number | null;
  estimated_monthly_rent: number | null;
  usage_status: UsageStatus | null;
  photos: string[];
  documents: { path: string; name: string }[];
  rental_start_date: string | null;
  rental_periods: RentalPeriod[];
  investment_strategy: InvestmentStrategy;
  property_value_history: PropertyValueRecord[];
  region_data: RegionData | null;
};

export type Property = BaseProperty & PropertyExtras;
export type PropertyInsert = BaseInsert & Partial<PropertyExtras>;
export const MAX_PROPERTY_PHOTO_BYTES = 1024 * 1024;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapProperty(row: any): Property {
  if (!row) return row;
  let rental_start_date: string | null = null;
  let rental_periods: RentalPeriod[] = [];
  let investment_strategy: InvestmentStrategy = "rental_income";
  let property_value_history: PropertyValueRecord[] = [];
  let region_data: RegionData | null = null;

  try {
    const meta = typeof row.metadata === "string" ? JSON.parse(row.metadata) : row.metadata;
    if (meta && typeof meta === "object") {
      rental_start_date = meta.rental_start_date ?? null;
      rental_periods = meta.rentPeriods ?? meta.rental_periods ?? [];
      investment_strategy = meta.investment_strategy ?? "rental_income";
      property_value_history = meta.property_value_history ?? [];
      region_data = meta.region_data ?? null;
    }
  } catch {
    // ignore
  }

  // Display only the latest value if history exists
  if (property_value_history.length > 0) {
    const sorted = [...property_value_history].sort((a, b) =>
      b.effectiveDate.localeCompare(a.effectiveDate),
    );
    row.estimated_value = sorted[0].value;
  }

  return {
    ...row,
    rental_start_date,
    rental_periods,
    investment_strategy,
    property_value_history,
    region_data,
  };
}

export function getActiveRent(property: Property): number {
  if (!property.rental_periods || property.rental_periods.length === 0) return 0;

  const now = new Date().toISOString().slice(0, 10);
  // Sort by startDate descending to get the most recently started active period
  const sorted = [...property.rental_periods].sort((a, b) =>
    b.startDate.localeCompare(a.startDate),
  );

  const activePeriod = sorted.find((p) => p.startDate <= now && (!p.endDate || p.endDate >= now));

  return activePeriod ? activePeriod.amount : 0;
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload: Record<string, any> = { ...input, user_id: u.user.id };

  // Default estimated_value to purchase_price when not provided.
  if (payload.estimated_value == null && typeof payload.purchase_price === "number") {
    payload.estimated_value = payload.purchase_price;
  }

  // Extract metadata fields
  const {
    rental_start_date,
    rental_periods,
    investment_strategy,
    property_value_history,
    region_data,
    ...rest
  } = payload;

  const meta = parseMetadata(rest.metadata);

  if (rental_start_date !== undefined) meta.rental_start_date = rental_start_date;
  if (rental_periods !== undefined) meta.rentPeriods = rental_periods;
  if (investment_strategy !== undefined) meta.investment_strategy = investment_strategy;
  if (region_data !== undefined) meta.region_data = region_data;

  let history = property_value_history ?? meta.property_value_history ?? [];
  if (
    payload.estimated_value != null &&
    (!property_value_history || property_value_history.length === 0)
  ) {
    // Auto-generate value record if estimated_value is provided but no history exists
    history = [
      ...history,
      {
        id: generateUUID(),
        value: payload.estimated_value,
        effectiveDate: new Date().toISOString().slice(0, 10),
        source: "auto_initial",
      },
    ];
  }
  meta.property_value_history = history;

  rest.metadata = meta;

  const { data, error } = await supabase
    .from("properties")
    .insert(rest as never)
    .select()
    .single();
  if (error) throw error;
  const created = mapProperty(data);

  createEvent({
    property_id: created.id,
    event_type: "property_created",
    title: "Property Created",
    description: `Added "${created.name}" to your portfolio.`,
    amount: created.purchase_price,
    metadata: {},
  }).catch(console.error);

  return created;
}

export async function updateProperty(id: string, patch: Partial<PropertyInsert>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload: Record<string, any> = { ...patch };

  // Extract metadata fields
  const {
    rental_start_date,
    rental_periods,
    investment_strategy,
    property_value_history,
    region_data,
    ...rest
  } = payload;

  const existing = await getProperty(id);

  if (
    rental_start_date !== undefined ||
    rental_periods !== undefined ||
    investment_strategy !== undefined ||
    property_value_history !== undefined ||
    region_data !== undefined ||
    patch.estimated_value !== undefined
  ) {
    const meta = existing ? parseMetadata(existing.metadata) : {};

    if (rental_start_date !== undefined) meta.rental_start_date = rental_start_date;
    if (rental_periods !== undefined) meta.rentPeriods = rental_periods;
    if (investment_strategy !== undefined) meta.investment_strategy = investment_strategy;
    if (region_data !== undefined) meta.region_data = region_data;

    let history = property_value_history ?? meta.property_value_history ?? [];
    if (patch.estimated_value !== undefined && property_value_history === undefined) {
      // Auto-generate a value record if the user is updating estimated_value directly
      const latestValue =
        history.length > 0
          ? [...history].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))[0].value
          : existing?.estimated_value;

      if (patch.estimated_value !== latestValue) {
        history = [
          ...history,
          {
            id: generateUUID(),
            value: patch.estimated_value,
            effectiveDate: new Date().toISOString().slice(0, 10),
            source: "auto_update",
          },
        ];
      }
    }
    if (history.length > 0) {
      meta.property_value_history = history;
    }

    rest.metadata = meta;
  }

  const { data, error } = await supabase
    .from("properties")
    .update(rest as never)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;

  const updated = mapProperty(data);

  // Track events if we have existing data to compare against
  if (existing) {
    if (
      existing.estimated_monthly_rent !== updated.estimated_monthly_rent &&
      updated.estimated_monthly_rent
    ) {
      const oldRent = existing.estimated_monthly_rent || 0;
      const newRent = updated.estimated_monthly_rent;
      createEvent({
        property_id: id,
        event_type: newRent > oldRent ? "rent_increased" : "rent_decreased",
        title: newRent > oldRent ? "Rent Increased" : "Rent Decreased",
        description: `Rent changed from $${oldRent} to $${newRent}.`,
        amount: newRent,
        old_amount: oldRent,
        metadata: {},
      }).catch(console.error);
    }

    if (existing.estimated_value !== updated.estimated_value && updated.estimated_value) {
      const oldVal = existing.estimated_value || 0;
      const newVal = updated.estimated_value;
      createEvent({
        property_id: id,
        event_type: "property_value_updated",
        title: "Property Value Updated",
        description: `Estimated value changed from $${oldVal} to $${newVal}.`,
        amount: newVal,
        old_amount: oldVal,
        metadata: {},
      }).catch(console.error);
    }
  }

  return updated;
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseMetadata(metadata: any): Record<string, any> {
  if (!metadata) return {};
  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata) || {};
    } catch {
      return {};
    }
  }
  return typeof metadata === "object" ? { ...metadata } : {};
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

  createEvent({
    property_id: propertyId,
    event_type: "property_photo_added",
    title: "Photos Added",
    description: `Added ${uploaded.length} photo(s).`,
    metadata: {},
  }).catch(console.error);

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

export async function setPropertyCoverPhoto(
  propertyId: string,
  photoPath: string,
): Promise<Property> {
  const current = await getProperty(propertyId);
  if (!current) throw new Error("Property not found");

  createEvent({
    property_id: propertyId,
    event_type: "property_updated",
    title: "Cover Photo Updated",
    description: "Changed property cover photo.",
    metadata: {},
  }).catch(console.error);

  return updateProperty(propertyId, { photo_url: photoPath });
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
