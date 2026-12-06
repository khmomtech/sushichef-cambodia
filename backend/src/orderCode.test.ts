/**
 * Order-number tests.
 *
 * The interesting part is not the string format, it is what happens when two
 * checkouts land in the same millisecond: the running number must come from a
 * locked counter, not from a read-then-write that both callers can win.
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { db } from './db';
import { allocateOrderCode, dayKey, formatOrderCode } from './orderCode';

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

test('the business day is Phnom Penh, not UTC', () => {
  // 18:30 UTC on 5 Dec is 01:30 on 6 Dec in Phnom Penh (UTC+7): an order taken
  // just after midnight should carry the new day, not the old one.
  assert.equal(dayKey(new Date('2026-12-05T18:30:00Z')), '261206');
  assert.equal(dayKey(new Date('2026-12-05T16:59:00Z')), '261205');
});

test('codes read as brand · day · running number', () => {
  assert.equal(formatOrderCode('251206', 7), 'SC-251206-007');
  assert.equal(formatOrderCode('251206', 42), 'SC-251206-042');
  assert.equal(formatOrderCode('251206', 1), 'SC-251206-001');
});

test('the running number grows past three digits instead of wrapping', () => {
  // Wrapping at 999 would collide with a number already printed on a receipt.
  assert.equal(formatOrderCode('251206', 1000), 'SC-251206-1000');
  assert.equal(formatOrderCode('251206', 12345), 'SC-251206-12345');
});

test('a different prefix is honoured', () => {
  assert.equal(formatOrderCode('251206', 3, 'BKK'), 'BKK-251206-003');
});

test('parallel allocations never repeat a number', async () => {
  if (!(await dbReady())) return;
  const day = dayKey();
  const before = await db.orderCodeSequence.findUnique({ where: { day } });

  // Ten checkouts at once is the case the old random suffix was standing in for.
  const codes = await Promise.all(Array.from({ length: 10 }, () => allocateOrderCode()));

  try {
    assert.equal(new Set(codes).size, codes.length, `duplicate code in ${codes.join(', ')}`);
    const numbers = codes.map((code) => Number(code.split('-')[2])).sort((a, b) => a - b);
    const start = (before?.last ?? 0) + 1;
    assert.deepEqual(numbers, Array.from({ length: 10 }, (_, index) => start + index));

    const after = await db.orderCodeSequence.findUnique({ where: { day } });
    assert.equal(after?.last, start + 9);
  } finally {
    // Leave the counter where the test found it so repeated runs stay identical.
    if (before) {
      await db.orderCodeSequence.update({ where: { day }, data: { last: before.last } });
    } else {
      await db.orderCodeSequence.deleteMany({ where: { day } });
    }
  }
});

test('the code is unique in the orders table, not just in the counter', async () => {
  if (!(await dbReady())) return;
  const code = await allocateOrderCode();
  const marker = randomBytes(4).toString('hex');
  const user = await db.user.create({
    data: { id: `usr_code_${marker}`, phone: `+85577${marker.slice(0, 6)}` },
  });
  const store = await db.store.findFirst();
  if (!store) {
    await db.user.delete({ where: { id: user.id } });
    return;
  }
  try {
    const order = await db.order.create({
      data: {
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
      },
    });
    assert.equal(order.code, code);
    await assert.rejects(
      db.order.create({
        data: {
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
        },
      }),
      /unique|constraint/i,
    );
  } finally {
    await db.order.deleteMany({ where: { userId: user.id } });
    await db.user.delete({ where: { id: user.id } });
  }
});
