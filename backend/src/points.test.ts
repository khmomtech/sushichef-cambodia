/**
 * Points-redemption integration test.
 *
 * Runs against the real database for the same reason as `cancel.test.ts`: the
 * behaviour under test is a conditional UPDATE, and the bug it prevents (points
 * going negative when two redeems race) only exists at the storage layer.
 *
 * Skips itself when MySQL is unreachable.
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { db } from './db';
import { InsufficientPointsError, spendPointsInTx } from './points';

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

test('two simultaneous redeems cannot spend the same points twice', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const user = await db.user.create({
    data: { phone: `+8559${marker()}`, name: 'Points Test', points: 50 },
  });
  try {
    const attempts = await Promise.allSettled([
      db.$transaction((tx) => spendPointsInTx(tx, user.id, 50)),
      db.$transaction((tx) => spendPointsInTx(tx, user.id, 50)),
    ]);

    const won = attempts.filter((a) => a.status === 'fulfilled');
    const lost = attempts.filter((a) => a.status === 'rejected');
    assert.equal(won.length, 1, 'only one redeem is paid for');
    assert.equal(lost.length, 1);
    assert.ok(
      (lost[0] as PromiseRejectedResult).reason instanceof InsufficientPointsError,
      'the loser gets insufficient_points',
    );

    const after = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    assert.equal(after.points, 0, 'never negative');
  } finally {
    await db.user.deleteMany({ where: { id: user.id } });
  }
});

test('a balance below the cost is refused without touching it', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const user = await db.user.create({
    data: { phone: `+8559${marker()}`, name: 'Points Test', points: 20 },
  });
  try {
    await assert.rejects(
      () => db.$transaction((tx) => spendPointsInTx(tx, user.id, 50)),
      InsufficientPointsError,
    );
    const after = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    assert.equal(after.points, 20);
  } finally {
    await db.user.deleteMany({ where: { id: user.id } });
  }
});
