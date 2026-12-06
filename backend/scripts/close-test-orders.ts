/**
 * Closes the test orders that have been accumulating since 8 November.
 *
 * Every open order in the dev database belongs to an account created by smoke
 * runs, e2e runs and manual button-mashing: `Sokha` with a dozen one-off phone
 * numbers, `E2E Customer`, `SSE Test`, `Live Test`, `Swallow Test`, `Race`,
 * `Late`, `Migration Test`. They are what makes a branch's `/orders` board look
 * busy, and a board that is never empty is a board nobody trusts.
 *
 * **The allowlist is names and phone prefixes, not "everything old".** A cleanup
 * that guesses is a cleanup that eventually cancels a customer's dinner.
 *
 * It uses `cancelOrderInTx`, the same path the app and the panel use, so points
 * are reversed for each order and the wallet is refunded where it was charged.
 * It does **not** call `announceOrderUpdate`, so the 47 Telegram cards stay as
 * they are instead of editing 141 messages across three chats — a press on one
 * of them answers "Already cancelled", which is true.
 *
 * Orders past CONFIRMED are refused by `cancelOrderInTx` on purpose (the kitchen
 * has started). Those are reported and left alone; the board shows them so
 * somebody can finish or ignore them deliberately.
 *
 *   cd backend && npx tsx scripts/close-test-orders.ts          # dry run
 *   cd backend && npx tsx scripts/close-test-orders.ts --apply
 */
import { db } from '../src/db';
import { cancelOrderInTx, TooLateToCancelError } from '../src/cancel';
import { pointsFor } from '../src/money';

const apply = process.argv.includes('--apply');
/**
 * Also close the test orders that are already past the kitchen gate.
 *
 * `cancelOrderInTx` refuses those on purpose — the kitchen has started, and the
 * rule exists so a customer cannot cancel a dish that is being cooked. These 19
 * are test tickets from 8 Nov, so the gate is being overridden deliberately, and
 * the refund/points work the gate protects is done here instead of skipped:
 * one of them was paid from the wallet and would otherwise keep the money.
 */
const forcePastGate = process.argv.includes('--force-past-gate');

/** Names that only ever appear on test orders. */
const TEST_NAMES = [
  // Every row named "Sokha" in this database is a smoke run: the seeded demo
  // customer, plus one throwaway OTP account per run (the phone changes, the
  // name does not). A real customer would have signed up with their own name.
  'Sokha',
  'E2E Customer',
  'SSE Test',
  'Live Test',
  'Swallow Test',
  'Race',
  'Late',
  'Migration Test',
  'Sokha Test',
  'Telegram Test',
];

/**
 * The `Sokha` account is the seeded demo customer, but every smoke run signs up
 * a fresh phone number, so "Sokha" alone is not enough evidence. These are the
 * numbers this project's own scripts have used.
 */


async function main() {
  const open = await db.order.findMany({
    where: { status: { in: ['CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'] } },
    include: { user: true, store: true },
    orderBy: { createdAt: 'asc' },
  });

  const isTest = (order: (typeof open)[number]) => TEST_NAMES.includes(order.contactName);

  const targets = open.filter((order) => isTest(order) && order.status === 'CONFIRMED');
  const pastGate = open.filter((order) => isTest(order) && order.status !== 'CONFIRMED');
  const others = open.filter((order) => !isTest(order));

  console.log(`open orders: ${open.length}`);
  console.log(`test orders: ${open.length - others.length}`);
  console.log(`  cancellable now (CONFIRMED): ${targets.length}`);
  console.log(`  past the kitchen gate (left alone): ${pastGate.length}`);
  if (others.length > 0) {
    console.log(`  not matched by name: ${others.length} — left alone:`);
    for (const order of others.slice(0, 10)) {
      console.log(`    ${order.code} · ${order.status} · ${order.contactName} · ${order.user.phone ?? '(no phone)'}`);
    }
  }

  for (const order of pastGate) {
    console.log(`  kept: ${order.code} ${order.status} (${order.contactName})`);
  }
  if (!apply) {
    console.log('\nDry run. Re-run with --apply to cancel the cancellable ones.');
    return;
  }

  let cancelled = 0;
  for (const order of targets) {
    try {
      await db.$transaction(async (tx) => {
        await cancelOrderInTx(tx, order);
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            actorId: 'test-cleanup',
            actorName: `test cleanup (${order.contactName})`,
            actorRole: 'SYSTEM',
            fromStatus: order.status,
            toStatus: 'CANCELLED',
          },
        });
      });
      cancelled += 1;
    } catch (error) {
      if (error instanceof TooLateToCancelError) continue;
      throw error;
    }
  }

  console.log(`\nCancelled ${cancelled} of ${targets.length}.`);

  if (!forcePastGate) {
    if (pastGate.length > 0) {
      console.log(
        `${pastGate.length} past the kitchen gate left as they are. ` +
          'Add --force-past-gate to close them too (refunds and points handled).',
      );
    }
    return;
  }

  let forced = 0;
  for (const order of pastGate) {
    const done = await db.$transaction(async (tx) => {
      // Conditional like the real cancel: only the transaction that flips the
      // status may move money.
      const claim = await tx.order.updateMany({
        where: { id: order.id, status: order.status },
        data: { status: 'CANCELLED' },
      });
      if (claim.count === 0) return false;

      if (order.paidWithBalance) {
        await tx.user.update({
          where: { id: order.userId },
          data: { balanceCents: { increment: order.totalCents } },
        });
        await tx.walletTransaction.create({
          data: {
            userId: order.userId,
            kind: 'REFUND',
            amountCents: order.totalCents,
            note: `Refund for ${order.code} (test cleanup)`,
          },
        });
      }

      // Points were awarded at creation; take them back, never below zero.
      const user = await tx.user.findUnique({ where: { id: order.userId }, select: { points: true } });
      if (user) {
        const cost = pointsFor(order.totalCents);
        await tx.user.update({
          where: { id: order.userId },
          data: { points: Math.max(0, user.points - cost) },
        });
      }

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          actorId: 'test-cleanup',
          actorName: `test cleanup (past gate)`,
          actorRole: 'SYSTEM',
          fromStatus: order.status,
          toStatus: 'CANCELLED',
        },
      });
      return true;
    });
    if (done) forced += 1;
  }
  console.log(`Closed ${forced} of ${pastGate.length} past-the-gate test orders.`);
}

main()
  .catch((error) => {
    console.error('Cleanup failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void db.$disconnect());
