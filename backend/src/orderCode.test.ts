/**
 * Order-number tests.
 *
 * The interesting part is not the string format, it is two things the format
 * has to survive: two checkouts landing in the same millisecond on the same
 * branch (the number must come from a locked counter, not a read-then-write
 * both callers can win), and two different branches checking out at once (each
 * must have its own sequence, starting at 001).
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { db } from './db';
import { allocateOrderCode, branchPrefix, dayKey, formatOrderCode } from './orderCode';

let dbChecked: boolean | null = null;
async function dbReady() {
  if (dbChecked !== null) return dbChecked;
  try {
    await db.orderCodeSequence.count();
    dbChecked = true;
  } catch {
    dbChecked = false;
  }
  return dbChecked;
}

/**
 * A day no real order will ever land on, so a test that increments a counter
 * cannot push live order numbers forward.
 */
const FAR_DAY = new Date('2031-01-01T03:00:00Z');
const FAR_KEY = dayKey(FAR_DAY);

test('the business day is Phnom Penh, not UTC', () => {
  // 18:30 UTC on 5 Dec is 01:30 on 6 Dec in Phnom Penh (UTC+7): an order taken
  // just after midnight should carry the new day, not the old one.
  assert.equal(dayKey(new Date('2026-12-05T18:30:00Z')), '261206');
  assert.equal(dayKey(new Date('2026-12-05T16:59:00Z')), '261205');
});

test('codes read as branch · day · running number', () => {
  assert.equal(formatOrderCode('BKK1', '251206', 7), 'BKK1-251206-007');
  assert.equal(formatOrderCode('BKK1', '251206', 42), 'BKK1-251206-042');
  assert.equal(formatOrderCode('BKK1', '251206', 1), 'BKK1-251206-001');
  assert.equal(formatOrderCode('TLK', '251206', 3), 'TLK-251206-003');
});

test('the running number grows past three digits instead of wrapping', () => {
  // Wrapping at 999 would collide with a number already printed on a receipt.
  assert.equal(formatOrderCode('BKK1', '251206', 1000), 'BKK1-251206-1000');
  assert.equal(formatOrderCode('BKK1', '251206', 12345), 'BKK1-251206-12345');
});

test('a branch without a code still gets a usable prefix', () => {
  // A branch added this morning, before anyone fills the field in, must not
  // produce a code that starts with a dash.
  assert.equal(branchPrefix('bkk1'), 'BKK1');
  assert.equal(branchPrefix(' ttp '), 'TTP');
  assert.equal(branchPrefix(null), 'SC');
  assert.equal(branchPrefix(undefined), 'SC');
  assert.equal(branchPrefix(''), 'SC');
  // Too short, too long, or punctuation: not a printed prefix.
  assert.equal(branchPrefix('B'), 'SC');
  assert.equal(branchPrefix('TOOLONGCODE'), 'SC');
  assert.equal(branchPrefix('B-K1'), 'SC');
});

test('parallel allocations never repeat a number', async () => {
  if (!(await dbReady())) return;
  const branch = 'TESTP';
  const key = { branch, day: FAR_KEY };
  const before = await db.orderCodeSequence.findUnique({ where: { branch_day: key } });
  await db.orderCodeSequence.deleteMany({ where: key });

  try {
    // Ten checkouts at once is the case the old random suffix was standing in for.
    const codes = await Promise.all(Array.from({ length: 10 }, () => allocateOrderCode(branch, FAR_DAY)));

    assert.equal(new Set(codes).size, codes.length, `duplicate code in ${codes.join(', ')}`);
    const numbers = codes.map((code) => Number(code.split('-')[2])).sort((a, b) => a - b);
    assert.deepEqual(numbers, Array.from({ length: 10 }, (_, index) => index + 1));
    assert.ok(codes.every((code) => code.startsWith(`${branch}-${FAR_KEY}-`)), codes.join(', '));

    const after = await db.orderCodeSequence.findUnique({ where: { branch_day: key } });
    assert.equal(after?.last, 10);
  } finally {
    await db.orderCodeSequence.deleteMany({ where: key });
    if (before) await db.orderCodeSequence.create({ data: before });
  }
});

test('each branch numbers its own day from 001', async () => {
  if (!(await dbReady())) return;
  const keys = ['AAAQQ', 'BBBQQ'].map((branch) => ({ branch, day: FAR_KEY }));
  await db.orderCodeSequence.deleteMany({ where: { day: FAR_KEY, branch: { in: ['AAAQQ', 'BBBQQ'] } } });

  try {
    // Interleaved on purpose: if the counter were shared, the second branch
    // would start at 003.
    const first = await allocateOrderCode('AAAQQ', FAR_DAY);
    const second = await allocateOrderCode('BBBQQ', FAR_DAY);
    const again = await allocateOrderCode('AAAQQ', FAR_DAY);

    assert.equal(first, `AAAQQ-${FAR_KEY}-001`);
    assert.equal(second, `BBBQQ-${FAR_KEY}-001`);
    assert.equal(again, `AAAQQ-${FAR_KEY}-002`);
  } finally {
    await db.orderCodeSequence.deleteMany({ where: { day: FAR_KEY, branch: { in: ['AAAQQ', 'BBBQQ'] } } });
  }
});

test('the code is unique in the orders table, not just in the counter', async () => {
  if (!(await dbReady())) return;
  const store = await db.store.findFirst();
  if (!store) return;
  const code = await allocateOrderCode(store.code, FAR_DAY);
  const marker = randomBytes(4).toString('hex');
  const user = await db.user.create({
    data: { id: `usr_code_${marker}`, phone: `+85577${marker.slice(0, 6)}` },
  });
  const order = {
    code,
    userId: user.id,
    storeId: store.id,
    mode: 'PICKUP',
    status: 'CONFIRMED',
    subtotalCents: 0,
    deliveryFeeCents: 0,
    taxCents: 0,
    totalCents: 0,
    contactName: 'Code Test',
    contactPhone: '+855000000000',
  } as const;
  try {
    const created = await db.order.create({ data: order });
    assert.equal(created.code, code);
    await assert.rejects(db.order.create({ data: order }), /unique|constraint/i);
  } finally {
    await db.order.deleteMany({ where: { userId: user.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.orderCodeSequence.deleteMany({ where: { day: FAR_KEY } });
  }
});
