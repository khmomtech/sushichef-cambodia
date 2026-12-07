/**
 * Cancelling an order, in one place.
 *
 * A cancel moves three things — the status, the wallet refund, and the points
 * that were awarded at creation — and every surface that can cancel must move
 * all three. Two surfaces can: `routes/orders.ts` (the customer) and
 * `routes/admin.ts` (the panel). The panel used to flip the status on its own,
 * so a wallet-paid order cancelled there was never credited back and kept its
 * points.
 *
 * The status change is a conditional `updateMany`, not `update`: both callers
 * read the order *before* opening the transaction, so two concurrent cancels
 * would both pass the `CANCELLABLE` check and both refund `totalCents`. Only
 * the transaction that actually flips CONFIRMED → CANCELLED (count === 1) may
 * move money — the same rule the wallet debit in routes/orders.ts already uses.
 */
import type { Prisma } from '@prisma/client';
import { CANCELLABLE } from './flow';
import { pointsFor } from './money';

/** Thrown when the order was already moved by someone else. Maps to 400 `too_late_to_cancel`. */
export class TooLateToCancelError extends Error {
  constructor() {
    super('too_late_to_cancel');
  }
}

/** The only fields the cancel needs from the caller's pre-transaction read. */
type CancellableOrder = {
  id: string;
  userId: string;
  code: string;
  totalCents: number;
  paidWithBalance: boolean;
};

/**
 * Who pressed cancel. The panel writes its own event from the signed-in
 * principal; the customer route passes this so a self-service cancel is not a
 * blank line in the kitchen's history — an order that quietly reads CANCELLED
 * with no author looks like a database glitch, and the kitchen still needs to
 * know the customer walked away before it starts cooking.
 */
export type CancelActor = { id: string; name: string; role: string };

/** Cancels one order inside an existing transaction and returns it, fully loaded. */
export async function cancelOrderInTx(
  tx: Prisma.TransactionClient,
  order: CancellableOrder,
  actor?: CancelActor,
) {
  const claim = await tx.order.updateMany({
    where: { id: order.id, status: { in: CANCELLABLE } },
    data: { status: 'CANCELLED' },
  });
  // Lost the race (or the check outside the transaction was stale): no refund.
  if (claim.count === 0) throw new TooLateToCancelError();

  // Same transaction as the status flip, so the trail can never disagree with
  // the order. CANCELLABLE holds only CONFIRMED, so that is the `from` status.
  if (actor) {
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        actorId: actor.id,
        actorName: actor.name.slice(0, 80),
        actorRole: actor.role.slice(0, 10),
        fromStatus: CANCELLABLE[0],
        toStatus: 'CANCELLED',
      },
    });
  }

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
        note: `Refund for ${order.code}`,
      },
    });
  }

  // Points are awarded at order creation, so a cancellation takes them back.
  await tx.user.update({
    where: { id: order.userId },
    data: { points: { decrement: pointsFor(order.totalCents) } },
  });

  return tx.order.findUniqueOrThrow({
    where: { id: order.id },
    include: { items: true, store: true },
  });
}
