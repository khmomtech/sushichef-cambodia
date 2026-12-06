/**
 * End-to-end business run against a live API.
 *
 *   cd backend && npx tsx scripts/e2e-business.ts
 *
 * Plays the real path a shop goes through, in order, as the real callers:
 *
 *   1. a new customer signs in by phone OTP
 *   2. they order a real dish for pickup at BKK1 (and the retry is idempotent)
 *   3. the BKK1 manager sees it; the Toul Kok manager does not
 *   4. the manager moves it CONFIRMED → PREPARING → READY → COMPLETED
 *   5. the customer sees COMPLETED, has earned points, and the order's history
 *      names the person who moved it
 *   6. a second order is cancelled by the manager, and the points come back
 *
 * It writes to whatever database API_BASE points at, so point it at a dev API.
 * Staff credentials come from STAFF_PHONE / STAFF_PASSWORD (BKK1) and
 * OTHER_STAFF_PHONE / OTHER_STAFF_PASSWORD (Toul Kok), defaulting to the local
 * branch managers created by scripts/create-branch-managers.ts.
 */

const API = process.env.API_BASE ?? 'http://127.0.0.1:4000/api';

const STAFF = {
  phone: process.env.STAFF_PHONE ?? '010 913 913',
  password: process.env.STAFF_PASSWORD ?? 'Copper-Mango-3940',
};
const OTHER_STAFF = {
  phone: process.env.OTHER_STAFF_PHONE ?? '087 913 913',
  password: process.env.OTHER_STAFF_PASSWORD ?? 'Maki-Ginger-5733',
};

let failures = 0;

function check(label: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

type Json = Record<string, any>;

async function call<T = Json>(
  method: string,
  path: string,
  options: { token?: string; adminToken?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; body: T | Json }> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.adminToken) headers['x-admin-token'] = options.adminToken;

  const response = await fetch(API + path, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let body: Json = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }
  return { status: response.status, body: body as Json };
}

const customerPhone = `+8559${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;

async function main() {
  console.log(`API: ${API}\n`);

  // ---- 1. customer signs in -------------------------------------------------
  const otp = await call('POST', '/auth/request-otp', { body: { phone: customerPhone } });
  check('customer requests an OTP', otp.status === 200, `HTTP ${otp.status}`);
  if (!otp.body.devCode) {
    console.log('\nNo devCode in the response — OTP_DEV_MODE is off, so this script cannot sign in.');
    console.log('Run the API with `npm run dev` (it sets OTP_DEV_MODE=1).');
    process.exitCode = 1;
    return;
  }
  const verified = await call('POST', '/auth/verify', { body: { phone: customerPhone, code: otp.body.devCode } });
  const customerToken: string = verified.body.token ?? '';
  check('customer signs in with the code', verified.status === 200 && Boolean(customerToken), `HTTP ${verified.status}`);

  // ---- 2. order a real dish -------------------------------------------------
  const menu = await call('GET', '/menu');
  const dish = (menu.body.items as Json[] | undefined)?.find((item) => item.available && item.priceCents > 0);
  if (!dish) {
    check('menu has an orderable dish', false);
    return;
  }
  const stores = await call('GET', '/stores');
  const bkk1 = (stores.body.stores as Json[] | undefined)?.find((store) => store.id === 'bkk1');
  check('BKK1 is open for ordering', Boolean(bkk1), bkk1?.name ?? 'missing');

  const orderBody = {
    mode: 'PICKUP',
    storeId: 'bkk1',
    contactName: 'E2E Customer',
    contactPhone: customerPhone,
    items: [{ menuItemId: dish.id, quantity: 2 }],
  };
  // One key for the submit and its retry: that is what a double tap looks like.
  const idempotencyKey = `e2e-${Date.now()}`;
  const placed = await call('POST', '/orders', {
    token: customerToken,
    body: orderBody,
    headers: { 'idempotency-key': idempotencyKey },
  });
  const order = placed.body.order as Json | undefined;
  check('customer places an order', placed.status === 201 && Boolean(order?.code), `HTTP ${placed.status} ${placed.body.error ?? ''}`);
  if (!order) return;
  console.log(`      order ${order.code} · 2 × ${dish.name} · $${(order.totalCents / 100).toFixed(2)} · ${order.status}`);

  const replay = await call('POST', '/orders', {
    token: customerToken,
    body: orderBody,
    headers: { 'idempotency-key': idempotencyKey },
  });
  check(
    'a retried submit does not create a second order',
    replay.status === 200 && (replay.body.order as Json)?.code === order.code,
    `HTTP ${replay.status} ${(replay.body.order as Json)?.code ?? ''}`,
  );

  // ---- 3. only the right branch sees it -------------------------------------
  const staffLogin = await call('POST', '/admin/login', { body: STAFF });
  const staffToken: string = staffLogin.body.token ?? '';
  check('BKK1 manager signs in', staffLogin.status === 200 && Boolean(staffToken), `HTTP ${staffLogin.status}`);

  const otherLogin = await call('POST', '/admin/login', { body: OTHER_STAFF });
  const otherToken: string = otherLogin.body.token ?? '';
  check('Toul Kok manager signs in', otherLogin.status === 200 && Boolean(otherToken), `HTTP ${otherLogin.status}`);

  const list = await call('GET', '/admin/orders?limit=100', { token: staffToken });
  const seenByBkk1 = (list.body.orders as Json[] | undefined)?.find((row) => row.code === order.code);
  check('BKK1 manager sees the order', Boolean(seenByBkk1));

  const otherList = await call('GET', '/admin/orders?limit=100', { token: otherToken });
  const seenByOther = (otherList.body.orders as Json[] | undefined)?.some((row) => row.code === order.code);
  check('Toul Kok manager does not', !seenByOther);
  const otherDirect = await call('GET', `/admin/orders?storeId=bkk1`, { token: otherToken });
  check('Toul Kok manager cannot ask for BKK1', otherDirect.status === 403, `HTTP ${otherDirect.status}`);

  // ---- 4. through the kitchen ----------------------------------------------
  for (const next of ['PREPARING', 'READY', 'COMPLETED']) {
    const moved = await call('POST', `/admin/orders/${order.id}/status`, { token: staffToken, body: { status: next } });
    check(`manager moves it to ${next}`, moved.status === 200 && (moved.body.order as Json)?.status === next, `HTTP ${moved.status}`);
  }

  // ---- 5. what the customer and the record show ----------------------------
  const customerOrders = await call('GET', '/orders', { token: customerToken });
  const mine = (customerOrders.body.orders as Json[] | undefined)?.find((row) => row.code === order.code);
  check('customer sees it COMPLETED', mine?.status === 'COMPLETED', `status ${mine?.status}`);

  const page = await call('GET', '/account?', { token: customerToken });
  const points = ((page.body.user as Json | undefined)?.points ?? (await call('GET', '/wallet', { token: customerToken })).body.points) as number;
  check('customer earned points', typeof points === 'number' && points > 0, `${points} points`);

  const after = await call('GET', '/admin/orders?limit=100', { token: staffToken });
  const recorded = (after.body.orders as Json[] | undefined)?.find((row) => row.code === order.code);
  const history = (recorded?.history as Json[] | undefined) ?? [];
  check('history names the manager for every move', history.length === 3, `${history.length} events`);
  check(
    'history carries the actor and the role',
    history.every((entry) => entry.actorName && entry.actorRole),
    history.map((entry) => `${entry.from}→${entry.to} ${entry.actorName}`).join(', '),
  );

  // ---- 6. cancel puts the points back --------------------------------------
  const before = ((await call('GET', '/wallet', { token: customerToken })).body.points ?? 0) as number;
  const second = await call('POST', '/orders', {
    token: customerToken,
    body: orderBody,
    headers: { 'idempotency-key': `e2e-cancel-${Date.now()}` },
  });
  const secondOrder = second.body.order as Json | undefined;
  check('a second order is placed', second.status === 201 && Boolean(secondOrder?.code), `HTTP ${second.status}`);

  const cancel = await call('POST', `/admin/orders/${secondOrder!.id}/status`, { token: staffToken, body: { status: 'CANCELLED' } });
  check('manager cancels it', cancel.status === 200 && (cancel.body.order as Json)?.status === 'CANCELLED', `HTTP ${cancel.status}`);

  const afterCancel = ((await call('GET', '/wallet', { token: customerToken })).body.points ?? 0) as number;
  check('points from the cancelled order are taken back', afterCancel === before, `${before} → ${afterCancel}`);

  // ---- 8. each branch numbers its own day -----------------------------------
  //
  // The order number leads with the branch, and the running number belongs to
  // that branch: BKK1's seventh order of the day and Toul Kok's first are two
  // unrelated counters. Two Toul Kok orders in a row must therefore differ by
  // exactly one, whatever BKK1 is doing at the same time.
  // The prefix lives on the admin copy of the branch, not the storefront's.
  const adminToken = process.env.ADMIN_TOKEN ?? 'sushichef-dev-admin-token';
  const branches = await call('GET', '/admin/stores', { adminToken });
  const branchList = (branches.body.stores as Json[] | undefined) ?? [];
  const bkk1Code = branchList.find((store) => store.id === 'bkk1')?.code as string | undefined;
  const tlk = branchList.find((store) => store.id !== 'bkk1' && store.code);
  check(
    'branches carry an order-code prefix',
    Boolean(bkk1Code),
    branchList.map((store) => `${store.code ?? '—'}`).join(' · '),
  );
  check('a BKK1 order is numbered under BKK1', String(order.code).startsWith(`${bkk1Code}-`), order.code);

  if (tlk) {
    const atBranch = (branchId: string) =>
      call('POST', '/orders', {
        token: customerToken,
        body: { ...orderBody, storeId: branchId },
        headers: { 'idempotency-key': `e2e-${branchId}-${Date.now()}` },
      });

    const firstTlk = (await atBranch(String(tlk.id))).body.order as Json | undefined;
    const secondTlk = (await atBranch(String(tlk.id))).body.order as Json | undefined;
    const serial = (code: string) => Number(String(code).split('-')[2]);
    check(
      `${tlk.name} numbers its own day`,
      Boolean(firstTlk?.code && secondTlk?.code) &&
        String(firstTlk!.code).startsWith(`${tlk.code}-`) &&
        String(secondTlk!.code).startsWith(`${tlk.code}-`) &&
        serial(secondTlk!.code) === serial(firstTlk!.code) + 1,
      `${firstTlk?.code ?? 'none'} → ${secondTlk?.code ?? 'none'}`,
    );
  }

  console.log(`\n${failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`}`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error('\nThe run stopped:', error);
  process.exitCode = 1;
});
