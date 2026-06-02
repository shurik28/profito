import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type InvestmentEvent = Database["public"]["Tables"]["investment_events"]["Row"];
export type InvestmentEventInsert = Database["public"]["Tables"]["investment_events"]["Insert"];

export async function listEvents(params?: {
  propertyId?: string;
  type?: "rental" | "expenses" | "property" | "investment" | "all";
  important_only?: boolean;
}): Promise<InvestmentEvent[]> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");

  let q = supabase.from("investment_events").select("*").order("occurred_at", { ascending: false });

  if (params?.propertyId && params.propertyId !== "all") {
    q = q.eq("property_id", params.propertyId);
  }

  if (params?.type && params.type !== "all") {
    const typeMapping = {
      rental: ["rental_started", "rent_increased", "rent_decreased"],
      expenses: [
        "expense_added",
        "recurring_expense_created",
        "recurring_expense_paused",
        "recurring_expense_updated",
      ],
      property: [
        "property_created",
        "property_updated",
        "property_photo_added",
        "property_value_updated",
      ],
      investment: ["purchase_price_updated", "estimated_value_updated", "strategy_changed"],
    };
    q = q.in("event_type", typeMapping[params.type]);
  } else if (params?.important_only) {
    const importantTypes = [
      "property_created",
      "rental_started",
      "rent_increased",
      "rent_decreased",
      "recurring_expense_paused",
      "recurring_expense_updated",
      "property_value_updated",
      "purchase_price_updated",
      "estimated_value_updated",
      "strategy_changed",
      "expense_added",
      "recurring_expense_created"
    ];
    q = q.in("event_type", importantTypes);
  }

  const { data, error } = await q;
  if (error) {
    console.error("Failed to fetch events:", error);
    return [];
  }
  return data ?? [];
}

export async function createEvent(input: Omit<InvestmentEventInsert, "user_id">) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return; // Don't block operations if user fetch fails silently

  const { error } = await supabase.from("investment_events").insert({
    ...input,
    user_id: u.user.id,
  });

  if (error) {
    console.error("Failed to log investment event", error, input);
  }
}
