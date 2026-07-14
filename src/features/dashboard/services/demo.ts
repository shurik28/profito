import { supabase } from "@/shared/supabase/client";
import type { ExpenseCategory } from "@/features/expenses/services/expenses";

// Realistic, premium-feeling demo portfolio: one UA flat + one IS cabin.
// Designed so dashboards, charts and analytics light up immediately.

type DemoProperty = {
  name: string;
  address: string;
  purchase_price: number;
  renovation_cost: number;
  current_value: number;
  notes: string;
  photo_url: string;
  monthly_rent: number;
  occupancy: number[]; // 12 multipliers (0 = vacant, 1 = full month)
  mortgage: {
    principal: number;
    interest_rate: number;
    term_months: number;
    monthly_payment: number;
    start_offset_years: number;
  };
  recurringExpenses: Array<{
    category: ExpenseCategory;
    amount: number;
    notes: string;
  }>;
  oneOffExpenses: Array<{
    category: ExpenseCategory;
    amount: number;
    monthOffset: number; // months ago
    notes: string;
  }>;
};

const PROPERTIES: DemoProperty[] = [
  {
    name: "Kyiv · Podil Loft",
    address: "Kostiantynivska St 12, Kyiv, Ukraine",
    purchase_price: 92000,
    renovation_cost: 14500,
    current_value: 138000,
    notes: "2-bed renovated loft in Podil. Long-term tenant since 2023.",
    photo_url:
      "https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1200&q=80",
    monthly_rent: 980,
    occupancy: [1, 1, 1, 1, 1, 1, 0.5, 1, 1, 1, 1, 1],
    mortgage: {
      principal: 70000,
      interest_rate: 6.4,
      term_months: 240,
      monthly_payment: 520,
      start_offset_years: 2,
    },
    recurringExpenses: [
      { category: "mortgage", amount: 520, notes: "Mortgage payment" },
      { category: "utilities", amount: 85, notes: "Building + internet" },
      { category: "insurance", amount: 28, notes: "Landlord policy" },
      { category: "maintenance", amount: 35, notes: "HOA reserves" },
    ],
    oneOffExpenses: [
      { category: "repairs", amount: 420, monthOffset: 7, notes: "Boiler service" },
      { category: "furniture", amount: 310, monthOffset: 4, notes: "Sofa replacement" },
      { category: "taxes", amount: 640, monthOffset: 2, notes: "Annual property tax" },
    ],
  },
  {
    name: "Reykjavík · Aurora Cabin",
    address: "Þingvallavegur 24, Selfoss, Iceland",
    purchase_price: 285000,
    renovation_cost: 32000,
    current_value: 372000,
    notes: "Short-stay cabin near Þingvellir. Premium nightly rates Oct–Mar.",
    photo_url:
      "https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=1200&q=80",
    monthly_rent: 3450,
    occupancy: [1, 0.95, 0.85, 0.6, 0.55, 0.7, 0.8, 0.9, 0.95, 1, 1, 1],
    mortgage: {
      principal: 220000,
      interest_rate: 5.2,
      term_months: 300,
      monthly_payment: 1310,
      start_offset_years: 3,
    },
    recurringExpenses: [
      { category: "mortgage", amount: 1310, notes: "Mortgage payment" },
      { category: "utilities", amount: 240, notes: "Geothermal + electricity" },
      { category: "insurance", amount: 95, notes: "Short-stay coverage" },
      { category: "maintenance", amount: 180, notes: "Cleaning + linens" },
    ],
    oneOffExpenses: [
      { category: "repairs", amount: 1280, monthOffset: 9, notes: "Hot tub refurbishment" },
      { category: "furniture", amount: 760, monthOffset: 5, notes: "Kitchenware refresh" },
      { category: "taxes", amount: 1850, monthOffset: 1, notes: "Annual municipal tax" },
    ],
  },
];

function dateOffset(monthsAgo: number, day = 1): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  d.setDate(day);
  return d.toISOString().slice(0, 10);
}

export async function seedDemoData() {
  const { data: u } = await supabase.auth.getUser();
  const user = u.user;
  if (!user) throw new Error("Not authenticated");

  for (const def of PROPERTIES) {
    const { data: prop, error: pErr } = await supabase
      .from("properties")
      .insert({
        user_id: user.id,
        name: def.name,
        address: def.address,
        purchase_price: def.purchase_price,
        renovation_cost: def.renovation_cost,
        current_value: def.current_value,
        notes: def.notes,
        photo_url: def.photo_url,
      })
      .select()
      .single();
    if (pErr) throw pErr;

    await supabase.from("mortgages").insert({
      user_id: user.id,
      property_id: prop.id,
      principal: def.mortgage.principal,
      interest_rate: def.mortgage.interest_rate,
      term_months: def.mortgage.term_months,
      monthly_payment: def.mortgage.monthly_payment,
      start_date: dateOffset(def.mortgage.start_offset_years * 12),
    });

    // 12 months of income (occupancy-weighted)
    const incomeRows = def.occupancy
      .map((occ, idx) => {
        const monthsAgo = 11 - idx;
        return {
          user_id: user.id,
          property_id: prop.id,
          amount: Math.round(def.monthly_rent * occ),
          received_on: dateOffset(monthsAgo, 5),
          source: "rent" as const,
          notes: occ < 1 ? `Partial month (${Math.round(occ * 100)}% occupancy)` : null,
        };
      })
      .filter((r) => r.amount > 0);
    if (incomeRows.length) {
      const { error } = await supabase.from("income").insert(incomeRows);
      if (error) throw error;
    }

    // 12 months recurring expenses
    const recurringRows = [] as Array<Record<string, unknown>>;
    for (let m = 11; m >= 0; m--) {
      for (const r of def.recurringExpenses) {
        recurringRows.push({
          user_id: user.id,
          property_id: prop.id,
          amount: r.amount,
          category: r.category,
          spent_on: dateOffset(m, 3),
          recurring: true,
          frequency: "monthly",
          notes: r.notes,
        });
      }
    }
    // One-off expenses
    for (const o of def.oneOffExpenses) {
      recurringRows.push({
        user_id: user.id,
        property_id: prop.id,
        amount: o.amount,
        category: o.category,
        spent_on: dateOffset(o.monthOffset, 14),
        recurring: false,
        notes: o.notes,
      });
    }
    if (recurringRows.length) {
      const { error } = await supabase.from("expenses").insert(recurringRows as never);
      if (error) throw error;
    }
  }
}

export async function clearDemoData() {
  const { data: u } = await supabase.auth.getUser();
  const user = u.user;
  if (!user) throw new Error("Not authenticated");
  // Delete in FK-safe order (no FKs configured but keep logical order)
  await supabase.from("expenses").delete().eq("user_id", user.id);
  await supabase.from("income").delete().eq("user_id", user.id);
  await supabase.from("mortgages").delete().eq("user_id", user.id);
  await supabase.from("properties").delete().eq("user_id", user.id);
}
