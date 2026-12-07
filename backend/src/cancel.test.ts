/**
 * Cancellation integration tests.
 *
 * These run against the real MySQL database, because what is being tested *is*
 * database behaviour: whether a conditional UPDATE lets exactly one of two
 * simultaneous cancels move money. A mocked Prisma would only assert that the
 * mock works.
 *
 * Each test creates its own user + order and deletes them afterwards, and the
 * file skips itself when MySQL is unreachable so `npm test` passes without a DB.
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { db } from './db';
import { cancelOrderInTx, TooLateToCancelError } from './cancel';
import { pointsFor } from './money';

const marker = () => randomBytes(6).toString('hex');

let dbChecked: boolean | null = null;
async function dbReady() {
  if (dbChecked !== null) return dbChecked;
  try {
    await db.user.count();
    dbChecked = true;
  } catch {
    dbChecked = false;
  }
  return dbChecked;
}

type Fixture = { userId: string; orderId: string; storeId: string };

/** Deletes only the rows this file made. */
async function cleanup(fixtures: Fixture[]) {
  const orderIds = fixtures.map((f) => f.orderId);
  const userIds = fixtures.map((f) => f.userId);
  await db.order.deleteMany({ where: { id: { in: orderIds } } });
  await db.walletTransaction.deleteMany({ where: { userId: { in: userIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
}

async function makeOrder(options: { status: string; totalCents?: number; points?: number }) {
  const store = await db.store.findFirst();
  assert.ok(store, 'the seeded database has at least one branch');
  const totalCents = options.totalCents ?? 1000;
  const user = await db.user.create({
    data: {
      phone: `+8559${marker()}`,
      name: 'Cancel Test',
      balanceCents: 0,
      points: options.points ?? 0,
    },
  });
  const order = await db.order.create({
    data: {
      code: `TST${marker().toUpperCase()}`,
      userId: user.id,
      storeId: store.id,
      mode: 'PICKUP',
      status: options.status,
      subtotalCents: totalCents,
      deliveryFeeCents: 0,
      taxCents: 0,
      totalCents,
      contactName: 'Cancel Test',
      contactPhone: '012000000',
      paidWithBalance: true,
    },
  });
  return { user, order, storeId: store.id };
}

test('two simultaneous cancels refund the wallet exactly once', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const { user, order, storeId } = await makeOrder({
    status: 'CONFIRMED',
    points: pointsFor(1000),
  });
  try {
    const attempts = await Promise.allSettled([
      db.$transaction((tx) => cancelOrderInTx(tx, order)),
      db.$transaction((tx) => cancelOrderInTx(tx, order)),
    ]);

    const won = attempts.filter((a) => a.status === 'fulfilled');
    const lost = attempts.filter((a) => a.status === 'rejected');
    assert.equal(won.length, 1, 'exactly one cancel wins the status flip');
    assert.equal(lost.length, 1, 'the loser is rejected, not silently accepted');
    assert.ok(
      (lost[0] as PromiseRejectedResult).reason instanceof TooLateToCancelError,
      'the loser fails with too_late_to_cancel',
    );

    const after = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    assert.equal(after.balanceCents, 1000, 'refunded once, not twice');
    assert.equal(after.points, 0, 'points taken back once, not twice');

    const refunds = await db.walletTransaction.count({
      where: { userId: user.id, kind: 'REFUND' },
    });
    assert.equal(refunds, 1, 'one REFUND row');
  } finally {
    await cleanup([{ userId: user.id, orderId: order.id, storeId }]);
  }
});

test('cancelling an order the kitchen already started moves no money', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const { user, order, storeId } = await makeOrder({ status: 'PREPARING', points: 10 });
  try {
    await assert.rejects(
      () => db.$transaction((tx) => cancelOrderInTx(tx, order)),
      TooLateToCancelError,
    );
    const after = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    assert.equal(after.balanceCents, 0, 'no refund');
    assert.equal(after.points, 10, 'points untouched');
    const still = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    assert.equal(still.status, 'PREPARING', 'status untouched');
  } finally {
    await cleanup([{ userId: user.id, orderId: order.id, storeId }]);
  }
});

test('a customer cancel records who walked away', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const { user, order, storeId } = await makeOrder({ status: 'CONFIRMED' });
  try {
    await db.$transaction((tx) =>
      cancelOrderInTx(tx, order, { id: 'customer', name: 'Sok Dara', role: 'CUSTOMER' }),
    );
    const events = await db.orderEvent.findMany({ where: { orderId: order.id } });
    assert.equal(events.length, 1, 'one history row for one cancel');
    assert.equal(events[0].actorRole, 'CUSTOMER');
    assert.equal(events[0].actorName, 'Sok Dara');
    assert.equal(events[0].fromStatus, 'CONFIRMED');
    assert.equal(events[0].toStatus, 'CANCELLED');
  } finally {
    await cleanup([{ userId: user.id, orderId: order.id, storeId }]);
  }
});
