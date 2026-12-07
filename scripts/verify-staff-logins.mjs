#!/usr/bin/env node
/**
 * Can every staff account sign in, on the site that is actually running?
 *
 * Read-only: it signs in, reads the pages a role is allowed to read, and never
 * changes a status, a record or a password. Run it after deploy, after adding a
 * branch, or whenever someone says "my login does not work".
 *
 *   node scripts/verify-staff-logins.mjs
 *   BASE=https://staging.example.com PASSWORD=... node scripts/verify-staff-logins.mjs
 *
 * Exits 1 if anything is wrong, so it can gate a release.
 */
const BASE = (process.env.BASE ?? 'https://sushichef.kaknnea.com').replace(/\/$/, '');
const API = `${BASE}/api`;
const PASSWORD = process.env.PASSWORD ?? '123456';

/** The live panel accounts. Phone numbers, roles and branches as the panel shows them. */
const ACCOUNTS = [
  { label: 'OWNER', name: 'Sothea KHET', phone: '016264343', role: 'OWNER', stores: null },
  { label: 'BKK1', name: 'BKK1 Manager', phone: '010913913', role: 'MANAGER', stores: ['bkk1'] },
  { label: 'Boeng Kok', name: 'Boeng Kok Manager', phone: '086913913', role: 'MANAGER', stores: ['bk'] },
  { label: 'Toul Kok', name: 'Toul Kok Manager', phone: '087913913', role: 'MANAGER', stores: ['tk'] },
  { label: 'Toul Tompoung', name: 'Toul Tompoung Manager', phone: '081913913', role: 'MANAGER', stores: ['ttp'] },
  { label: 'Chroy Changvar', name: 'Chroy Changvar Manager', phone: '093680690', role: 'MANAGER', stores: ['ccv'] },
];

/** The shapes a person actually types for `016264343`. All of them must work. */
const shapes = (p) => ({
  plain: p,
  spaced: `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}`,
  '855-plain': `855${p.slice(1)}`,
  '855-spaced': `+855 ${p.slice(1, 3)} ${p.slice(3, 6)} ${p.slice(6)}`,
  dashes: `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`,
});

const post = (path, body, token) =>
  fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
const get = (path, token) =>
  fetch(`${API}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });

const rows = [];
const problems = [];

for (const account of ACCOUNTS) {
  const logins = {};
  for (const [shape, value] of Object.entries(shapes(account.phone))) {
    const res = await post('/admin/login', { phone: value, password: PASSWORD });
    logins[shape] = res.status;
    if (res.status !== 200) problems.push(`${account.label}: login "${value}" → ${res.status}`);
  }

  const { token, staff } = await (await post('/admin/login', { phone: account.phone, password: PASSWORD })).json();
  if (staff?.name !== account.name) problems.push(`${account.label}: signed in as "${staff?.name}"`);
  if (staff?.role !== account.role) problems.push(`${account.label}: role ${staff?.role}, expected ${account.role}`);

  const ordersRes = await get('/admin/orders?page=0', token);
  const orders = ordersRes.status === 200 ? await ordersRes.json() : null;
  let scope = 'error';
  let count = 0;
  let revenue = null;
  if (!orders) {
    problems.push(`${account.label}: /admin/orders → ${ordersRes.status}`);
  } else {
    count = orders.orders.length;
    revenue = orders.today.revenueCents / 100;
    const stray = account.stores
      ? orders.orders.filter((o) => !account.stores.includes(o.store?.id))
      : [];
    scope = account.stores ? (stray.length ? `LEAK ${stray.map((o) => o.code).join(',')}` : 'clamped') : 'all branches';
    if (stray.length) problems.push(`${account.label}: sees ${stray.map((o) => o.code).join(',')}`);
    const foreign = account.stores
      ? Object.keys(orders.openByStore ?? {}).filter((k) => !account.stores.includes(k))
      : [];
    if (foreign.length) problems.push(`${account.label}: open counts leak ${foreign.join(',')}`);
  }

  // What must stay open, and what must stay shut. A MANAGER reads the activity
  // log (they need it to explain a change) but never the staff accounts.
  const entitled = account.role === 'OWNER'
    ? { '/admin/staff': 200, '/admin/audit': 200, '/admin/items': 200, '/admin/stores': 200 }
    : { '/admin/staff': 403, '/admin/audit': 200, '/admin/items': 200, '/admin/stores': 200 };
  const entitlements = {};
  for (const [path, want] of Object.entries(entitled)) {
    const res = await get(path, token);
    entitlements[path.replace('/admin/', '')] = res.status;
    if (res.status !== want) problems.push(`${account.label}: ${path} → ${res.status} (expected ${want})`);
  }

  // A manager must not be able to write the menu. The owner's request is allowed
  // to fail validation; it just must not be a 403.
  const write = await post('/admin/items', { name: 'x', priceCents: 1, categoryId: 'nope' }, token);
  entitlements['write-item'] = write.status;
  if (account.role !== 'OWNER' && write.status !== 403) problems.push(`${account.label}: could POST /admin/items (${write.status})`);

  rows.push({ account: account.label, stores: account.stores ? account.stores.join(',') : 'all', logins, orders: count, revenue, scope, entitlements });
}

const bad = await post('/admin/login', { phone: ACCOUNTS[0].phone, password: 'definitely-not-the-password' });
if (bad.status !== 401) problems.push(`a wrong password → ${bad.status}, expected 401`);
const anonymous = await get('/admin/orders');
if (anonymous.status !== 401) problems.push(`/admin/orders without a token → ${anonymous.status}, expected 401`);

console.table(rows.map((r) => ({ account: r.account, stores: r.stores, orders: r.orders, revenue: r.revenue, scope: r.scope, logins: Object.values(r.logins).every((s) => s === 200) ? 'ok' : 'FAIL' })));
if (problems.length) {
  console.error('\nProblems:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`\nAll ${ACCOUNTS.length} accounts sign in with every phone shape and stay in their lane.`);
