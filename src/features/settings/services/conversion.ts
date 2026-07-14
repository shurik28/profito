import { supabase } from "@/shared/supabase/client";
import { getExchangeRate } from "@/features/properties/services/rates";

export async function recalculatePortfolioCurrency(from: string, to: string): Promise<number> {
  const rate = await getExchangeRate(from, to);
  if (rate === 1) return 1;

  // 1. Recalculate properties
  const { data: properties, error: pErr } = await supabase.from("properties").select("*");
  if (pErr) throw pErr;
  if (properties && properties.length > 0) {
    for (const prop of properties) {
      const { error } = await supabase
        .from("properties")
        .update({
          purchase_price: (prop.purchase_price ?? 0) * rate,
          estimated_value: prop.estimated_value
            ? prop.estimated_value * rate
            : (prop.purchase_price ?? 0) * rate,
          current_value: prop.current_value
            ? prop.current_value * rate
            : (prop.purchase_price ?? 0) * rate,
          estimated_monthly_rent: prop.estimated_monthly_rent
            ? prop.estimated_monthly_rent * rate
            : null,
          renovation_cost: (prop.renovation_cost ?? 0) * rate,
        })
        .eq("id", prop.id);
      if (error) throw error;
    }
  }

  // 2. Recalculate mortgages
  const { data: mortgages, error: mErr } = await supabase.from("mortgages").select("*");
  if (mErr) throw mErr;
  if (mortgages && mortgages.length > 0) {
    for (const m of mortgages) {
      const { error } = await supabase
        .from("mortgages")
        .update({
          principal: (m.principal ?? 0) * rate,
          monthly_payment: (m.monthly_payment ?? 0) * rate,
        })
        .eq("id", m.id);
      if (error) throw error;
    }
  }

  // 3. Recalculate expenses
  const { data: expenses, error: eErr } = await supabase.from("expenses").select("*");
  if (eErr) throw eErr;
  if (expenses && expenses.length > 0) {
    for (const exp of expenses) {
      const { error } = await supabase
        .from("expenses")
        .update({
          amount: (exp.amount ?? 0) * rate,
        })
        .eq("id", exp.id);
      if (error) throw error;
    }
  }

  // 4. Recalculate income
  const { data: incomes, error: iErr } = await supabase.from("income").select("*");
  if (iErr) throw iErr;
  if (incomes && incomes.length > 0) {
    for (const inc of incomes) {
      const { error } = await supabase
        .from("income")
        .update({
          amount: (inc.amount ?? 0) * rate,
        })
        .eq("id", inc.id);
      if (error) throw error;
    }
  }

  return rate;
}
