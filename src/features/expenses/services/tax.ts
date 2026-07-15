import { supabase } from "@/shared/supabase/client";
import { type Database } from "@/shared/supabase/types";

// Temporarily define the type if not yet present in generated types
export type TaxCategory = {
  id: string;
  name_key: string;
  default_name: string;
  description: string | null;
  is_deductible: boolean;
};

export async function listTaxCategories(): Promise<TaxCategory[]> {
  const { data, error } = await supabase
    .from("tax_categories")
    .select("*")
    .order("default_name", { ascending: true });

  if (error) {
    console.error("Failed to fetch tax categories:", error);
    return [];
  }

  return data as TaxCategory[];
}
