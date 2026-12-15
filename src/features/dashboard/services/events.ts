import { supabase } from "@/shared/supabase/client";
import type { Database } from "@/shared/supabase/types";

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
        "capital_improvement_added"
      ],
      property: [
        "property_created",
        "property_value_updated",
      ],
      investment: ["purchase_price_updated", "estimated_value_updated"],
    };
    q = q.in("event_type", typeMapping[params.type]);
  } else if (params?.important_only) {
    const importantTypes = [
      "property_created",
      "rental_started",
      "rent_increased",
      "rent_decreased",
      "property_value_updated",
      "purchase_price_updated",
      "estimated_value_updated",
      "expense_added",
      "capital_improvement_added",
    ];
    q = q.in("event_type", importantTypes);
  }

  const { data, error } = await q;
  if (error) {
    console.error("Failed to fetch events:", error);
    return [];
  }

  let dbEvents = data ?? [];

  // Exclude redundant DB events that we will synthesize from core property data
  const redundantTypes = [
    "property_created",
    "rental_started",
    "rent_increased",
    "rent_decreased",
    "property_value_updated",
    "estimated_value_updated",
    "purchase_price_updated",
    "expense_added",
    "capital_improvement_added",
    "recurring_expense_created",
    "recurring_expense_paused",
    "recurring_expense_updated",
    "property_updated",
    "property_photo_added",
    "strategy_changed",
  ];
  dbEvents = dbEvents.filter((e) => !redundantTypes.includes(e.event_type));

  // Synthesize events from properties to ensure historical accuracy based on core data
  const { listProperties } = await import("@/features/properties/services/properties");
  const properties = await listProperties();

  const { listExpenses } = await import("@/features/expenses/services/expenses");
  const expenses = await listExpenses(params?.propertyId && params.propertyId !== "all" ? { propertyId: params.propertyId } : undefined);

  let synthesizedEvents: InvestmentEvent[] = [];

  for (const exp of expenses) {
    const isCapital = exp.expense_type === "capital";
    synthesizedEvents.push({
      id: exp.id,
      user_id: exp.user_id,
      property_id: exp.property_id,
      event_type: isCapital ? "capital_improvement_added" : "expense_added",
      title: isCapital ? "Capital Improvement Added" : "Expense Added",
      description: exp.notes ? exp.notes : `Added for ${exp.category}.`,
      amount: exp.amount,
      old_amount: null,
      metadata: typeof exp.metadata === "object" && exp.metadata !== null ? exp.metadata : {},
      occurred_at: exp.spent_on ? new Date(exp.spent_on).toISOString() : exp.created_at,
      created_at: exp.created_at,
    });
  }

  for (const property of properties) {
    if (params?.propertyId && params.propertyId !== "all" && property.id !== params.propertyId) {
      continue;
    }

    // Property Created / Purchased
    synthesizedEvents.push({
      id: `${property.id}_created`,
      user_id: u.user.id,
      property_id: property.id,
      event_type: "property_created",
      title: "Property Purchased",
      description: null,
      amount: property.purchase_price ?? null,
      old_amount: null,
      metadata: {},
      occurred_at: property.purchase_date
        ? new Date(property.purchase_date).toISOString()
        : property.created_at,
      created_at: property.created_at,
    });

    // Rental Periods
    if (property.rental_periods && property.rental_periods.length > 0) {
      // Sort periods by start date just in case
      const sortedPeriods = [...property.rental_periods].sort((a, b) =>
        a.startDate.localeCompare(b.startDate),
      );

      sortedPeriods.forEach((period, idx) => {
        let eventType = "rental_started";
        let title = "Rental Started";
        let oldAmount = null;

        if (idx > 0) {
          const prevAmount = Number(sortedPeriods[idx - 1].amount);
          const currentAmount = Number(period.amount);

          // Skip if the rent amount didn't change
          if (currentAmount === prevAmount) {
            return;
          }

          if (currentAmount > prevAmount) {
            eventType = "rent_increased";
            title = "Rent Increased";
          } else if (currentAmount < prevAmount) {
            eventType = "rent_decreased";
            title = "Rent Decreased";
          } else {
            eventType = "rent_increased"; // Or some updated type
            title = "Rent Updated";
          }
          oldAmount = prevAmount;
        }

        synthesizedEvents.push({
          id: `rent_${period.id || idx}`,
          user_id: u.user.id,
          property_id: property.id,
          event_type: eventType,
          title: title,
          description: null,
          amount: period.amount,
          old_amount: oldAmount,
          metadata: {},
          occurred_at: new Date(period.startDate).toISOString(),
          created_at: new Date(period.startDate).toISOString(),
        });
      });
    }

    // Property Value History
    if (property.property_value_history && property.property_value_history.length > 0) {
      const sortedHistory = [...property.property_value_history].sort((a, b) =>
        a.effectiveDate.localeCompare(b.effectiveDate),
      );

      sortedHistory.forEach((hist, idx) => {
        let oldAmount = null;
        if (idx > 0) {
          oldAmount = sortedHistory[idx - 1].value;
        } else if (property.purchase_price) {
          oldAmount = property.purchase_price;
        }

        // Only add event if it's not the initial value that matches purchase price
        // OR if it's the only one and we want to show it. Actually, showing all value updates is fine.
        synthesizedEvents.push({
          id: `val_${hist.id || idx}`,
          user_id: u.user.id,
          property_id: property.id,
          event_type: "property_value_updated",
          title: "Property Value Updated",
          description: hist.source === "auto_initial" ? "Initial estimated value" : null,
          amount: hist.value,
          old_amount: oldAmount,
          metadata: {},
          occurred_at: new Date(hist.effectiveDate).toISOString(),
          created_at: new Date(hist.effectiveDate).toISOString(),
        });
      });
    }
  }

  // Filter synthesized events by requested type/important_only just like we did the SQL query
  if (params?.type && params.type !== "all") {
    const typeMapping = {
      rental: ["rental_started", "rent_increased", "rent_decreased"],
      expenses: [
        "expense_added",
        "capital_improvement_added",
      ],
      property: [
        "property_created",
        "property_value_updated",
      ],
      investment: ["purchase_price_updated", "estimated_value_updated"],
    };
    synthesizedEvents = synthesizedEvents.filter((e) =>
      typeMapping[params.type as keyof typeof typeMapping].includes(e.event_type),
    );
  } else if (params?.important_only) {
    const importantTypes = [
      "property_created",
      "rental_started",
      "rent_increased",
      "rent_decreased",
      "property_value_updated",
      "purchase_price_updated",
      "estimated_value_updated",
      "expense_added",
      "capital_improvement_added",
    ];
    synthesizedEvents = synthesizedEvents.filter((e) => importantTypes.includes(e.event_type));
  }

  // Combine and sort
  const allEvents = [...dbEvents, ...synthesizedEvents].sort(
    (a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime(),
  );

  return allEvents;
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
