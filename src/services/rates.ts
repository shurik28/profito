export async function getExchangeRate(from: string, to: string): Promise<number> {
  const cleanFrom = from.toUpperCase();
  const cleanTo = to.toUpperCase();
  if (cleanFrom === cleanTo) return 1;

  const res = await fetch(`https://open.er-api.com/v6/latest/${cleanFrom}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch exchange rates: ${res.statusText}`);
  }
  const data = await res.json();
  if (data.result !== "success") {
    throw new Error(`Failed to fetch exchange rates for ${cleanFrom}`);
  }
  const rate = data.rates[cleanTo];
  if (typeof rate !== "number") {
    throw new Error(`Unsupported currency conversion: ${cleanFrom} to ${cleanTo}`);
  }
  return rate;
}
