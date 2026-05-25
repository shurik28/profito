import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

const email = 'mr.mehanik@gmail.com';
const password = 'Rentiva-' + crypto.randomBytes(6).toString('base64url') + '!9';

// Try to create; if exists, fetch and update password
let userId;
const { data: created, error: createErr } = await admin.auth.admin.createUser({
  email, password, email_confirm: true,
  user_metadata: { full_name: 'Mehanik Admin' },
});

if (createErr) {
  if (!/already|registered|exists/i.test(createErr.message)) throw createErr;
  // find existing
  const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const existing = list.users.find(u => u.email === email);
  if (!existing) throw new Error('User exists but not found in first page');
  userId = existing.id;
  await admin.auth.admin.updateUserById(userId, { password, email_confirm: true });
  console.log('Updated existing user:', userId);
} else {
  userId = created.user.id;
  console.log('Created user:', userId);
}

// Ensure profile exists
await admin.from('profiles').upsert({ id: userId, full_name: 'Mehanik Admin', currency: 'EUR', locale: 'en' });

// Clear any prior demo data for idempotency
await admin.from('income').delete().eq('user_id', userId);
await admin.from('expenses').delete().eq('user_id', userId);
await admin.from('mortgages').delete().eq('user_id', userId);
await admin.from('properties').delete().eq('user_id', userId);

// Seed two properties
const props = [
  {
    user_id: userId, name: 'Kyiv Podil Loft', address: 'Andriivskyi Uzviz 12, Kyiv, Ukraine',
    purchase_price: 145000, renovation_cost: 18000, current_value: 178000,
    metadata: { country: 'UA', city: 'Kyiv', type: 'apartment', area_sqm: 62, bedrooms: 2, monthly_rent: 950, occupancy: 0.92 },
    notes: 'Renovated loft in historic district. Short-term + long-term mix.',
  },
  {
    user_id: userId, name: "Reykjavík Aurora Cabin", address: 'Laugavegur 88, Reykjavík, Iceland',
    purchase_price: 320000, renovation_cost: 42000, current_value: 395000,
    metadata: { country: 'IS', city: 'Reykjavík', type: 'cabin', area_sqm: 78, bedrooms: 2, monthly_rent: 2400, occupancy: 0.78 },
    notes: 'Tourist cabin near city center. Seasonal occupancy.',
  },
];
const { data: insertedProps, error: pErr } = await admin.from('properties').insert(props).select();
if (pErr) throw pErr;

const today = new Date();
const monthDate = (offset) => {
  const d = new Date(today.getFullYear(), today.getMonth() - offset, 5);
  return d.toISOString().slice(0, 10);
};

const incomeRows = [];
const expenseRows = [];
const mortgageRows = [];

for (const p of insertedProps) {
  const meta = p.metadata;
  const rent = meta.monthly_rent;
  const occ = meta.occupancy;
  // 12 months of income
  for (let m = 0; m < 12; m++) {
    const variance = 0.9 + Math.random() * 0.25;
    incomeRows.push({
      user_id: userId, property_id: p.id, source: 'rent',
      amount: Math.round(rent * occ * variance),
      received_on: monthDate(m),
      notes: m === 0 ? 'Current month' : null,
    });
  }
  // Recurring expenses
  const recurring = [
    { category: 'mortgage', amount: Math.round(p.purchase_price * 0.004), notes: 'Monthly mortgage payment' },
    { category: 'utilities', amount: meta.country === 'IS' ? 180 : 95 },
    { category: 'insurance', amount: meta.country === 'IS' ? 65 : 35 },
    { category: 'maintenance', amount: 80 },
  ];
  for (const r of recurring) {
    for (let m = 0; m < 12; m++) {
      expenseRows.push({
        user_id: userId, property_id: p.id,
        category: r.category, amount: r.amount,
        spent_on: monthDate(m), recurring: true, frequency: 'monthly',
        notes: r.notes ?? null,
      });
    }
  }
  // One-off expenses
  expenseRows.push({ user_id: userId, property_id: p.id, category: 'repairs', amount: meta.country === 'IS' ? 1250 : 480, spent_on: monthDate(3), recurring: false, notes: 'Plumbing fix' });
  expenseRows.push({ user_id: userId, property_id: p.id, category: 'other', amount: 320, spent_on: monthDate(7), recurring: false, notes: 'Furniture refresh' });

  // Mortgage
  const principal = Math.round(p.purchase_price * 0.7);
  mortgageRows.push({
    user_id: userId, property_id: p.id,
    principal, interest_rate: meta.country === 'IS' ? 5.2 : 9.5,
    term_months: 300, monthly_payment: Math.round(p.purchase_price * 0.004),
    start_date: monthDate(18),
  });
}

const r1 = await admin.from('income').insert(incomeRows);
if (r1.error) throw r1.error;
const r2 = await admin.from('expenses').insert(expenseRows);
if (r2.error) throw r2.error;
const r3 = await admin.from('mortgages').insert(mortgageRows);
if (r3.error) throw r3.error;

console.log('\n✅ DONE');
console.log('Email:    ', email);
console.log('Password: ', password);
console.log('Properties:', insertedProps.length, '| Income rows:', incomeRows.length, '| Expense rows:', expenseRows.length);
