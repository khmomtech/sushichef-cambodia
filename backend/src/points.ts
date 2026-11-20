/**
 * Spending points is a conditional debit, for the same reason the wallet debit
 * is: a balance read outside the transaction is not a balance.
 *
 * `POST /rewards/:id/redeem` used to check `user.points < reward.pointsCost`
 * on a row read before the transaction, then decrement unconditionally — two
 * parallel redeems of the same reward both passed the check and both decremented,
 * leaving a negative balance.
 */
import type { Prisma } from '@prisma/client';

/** Thrown when the balance no longer covers the cost. Maps to 400 `insufficient_points`. */
export class InsufficientPointsError extends Error {
  constructor() {
    super('insufficient_points');
  }
}

/** Debits `cost` points inside `tx`, or throws when the balance does not cover it. */
export async function spendPointsInTx(tx: Prisma.TransactionClient, userId: string, cost: number) {
  const claim = await tx.user.updateMany({
    where: { id: userId, points: { gte: cost } },
    data: { points: { decrement: cost } },
  });
  if (claim.count === 0) throw new InsufficientPointsError();
  return tx.user.findUniqueOrThrow({ where: { id: userId } });
}
