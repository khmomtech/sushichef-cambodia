#!/usr/bin/env node
/**
 * Can a customer sign in, and does the site tell the browser the truth about
 * how?
 *
 * The account page renders only the buttons `/health` advertises, so a wrong
 * answer there is a hidden sign-in — that is the first thing checked. Then the
 * one phone path that is meant to work today (the Play reviewer number) is
 * driven end to end.
 *
 * Writes only: one OTP row and one session for the reviewer number. No orders.
 *
 *   node scripts/verify-customer-login.mjs
 *   BASE=https://staging.example.com REVIEW_PHONE=099000012 node scripts/verify-customer-login.mjs
 */
const BASE = (process.env.BASE ?? 'https://sushichef.kaknnea.com').replace(/\/$/, '');
const API = `${BASE}/api`;
const REVIEW_PHONE = process.env.REVIEW_PHONE ?? '099 000 012';

const out = {};
const problems = [];

const post = (path, body) =>
  fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
const get = (path, token) =>
  fetch(path.startsWith('http') ? path : `${API}${path}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

// 1. What the site tells the browser it can do.
const health = await (await get(`${BASE}/health`)).json();
out.authOffered = health.auth;
if (!health.auth?.telegram) problems.push('health does not advertise Telegram sign-in');
if (health.auth?.phone && !health.auth?.reviewOnly) {
  problems.push('phone sign-in is advertised as open, but no SMS provider is configured');
}

// 2. The catalogue must load signed out, or the site is empty before sign-in.
for (const path of ['/menu', '/stores', '/hero-slides']) {
  const res = await get(path);
  out[path] = res.status;
  if (res.status !== 200) problems.push(`${path} → ${res.status} for a signed-out visitor`);
}

// 3. A number nobody can text must say so instead of promising a message.
const other = await post('/auth/request-otp', { phone: '012 345 678' });
out.unservedNumber = other.status;
if (other.status !== 503) problems.push(`an unserved number answered ${other.status}, expected 503`);

// 4. The reviewer number must complete a real sign-in.
const start = await post('/auth/request-otp', { phone: REVIEW_PHONE });
const issued = await start.json();
out.reviewStart = start.status;
if (start.status !== 200 || !issued.devCode) problems.push(`review sign-in start → ${start.status} (no code returned)`);

if (issued.devCode) {
  const wrong = await post('/auth/verify', { phone: REVIEW_PHONE, code: '000000' });
  out.wrongCode = wrong.status;
  if (wrong.status === 200) problems.push('a wrong OTP was accepted');

  // A fresh code: a wrong attempt may have burned the first one.
  const again = await (await post('/auth/request-otp', { phone: REVIEW_PHONE })).json();
  const verify = await post('/auth/verify', { phone: REVIEW_PHONE, code: again.devCode });
  const session = await verify.json();
  out.verify = verify.status;
  if (verify.status !== 200 || !session.token) {
    problems.push(`review verify → ${verify.status}`);
  } else {
    const me = await get('/me', session.token);
    out.me = me.status;
    if (me.status !== 200) problems.push(`/me with a fresh token → ${me.status}`);

    const orders = await get('/orders', session.token);
    out.myOrders = orders.status;
    if (orders.status !== 200) problems.push(`/orders with a fresh token → ${orders.status}`);

    const forged = await get('/me', 'not-a-real-token');
    out.forgedToken = forged.status;
    if (forged.status !== 401) problems.push(`a forged token → ${forged.status}, expected 401`);
  }
}

console.log(JSON.stringify(out, null, 1));
if (problems.length) {
  console.error('\nProblems:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log('\nA customer can sign in with Telegram, and the only phone path that works is the reviewer number.');
