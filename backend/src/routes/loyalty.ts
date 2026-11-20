import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { db } from '../db';
import { publicUser } from './auth';
import { walletTopUpEnabled } from '../demo';
import { InsufficientPointsError, spendPointsInTx } from '../points';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function rewardCode() {
  const suffix = Array.from(
    { length: 6 },
    () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
  ).join('');
  return `RW-${suffix}`;
}

const loyaltyRoutes: FastifyPluginAsync = async (app) => {
  app.get('/rewards', { preHandler: app.authed }, async (request) => {
    const [user, rewards, redemptions] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: request.user.sub } }),
      db.reward.findMany({ where: { active: true }, orderBy: { pointsCost: 'asc' } }),
      db.redemption.findMany({
        where: { userId: request.user.sub },
        orderBy: { createdAt: 'desc' },
        include: { reward: true },
      }),
    ]);

    return {
      points: user.points,
      rewards: rewards.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        pointsCost: r.pointsCost,
        kind: r.kind,
        valueCents: r.valueCents,
        affordable: user.points >= r.pointsCost,
      })),
      redemptions: redemptions.map((r) => ({
        id: r.id,
        code: r.code,
        title: r.reward.title,
        pointsCost: r.reward.pointsCost,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  });

  app.post('/rewards/:id/redeem', { preHandler: app.authed }, async (request, reply) => {
    const parsed = z.object({ id: z.string() }).safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const reward = await db.reward.findUnique({ where: { id: parsed.data.id } });
    if (!reward || !reward.active) return reply.code(404).send({ error: 'not_found' });

    const user = await db.user.findUniqueOrThrow({ where: { id: request.user.sub } });
    if (user.points < reward.pointsCost) {
      return reply.code(400).send({ error: 'insufficient_points' });
    }

    const code = rewardCode();
    // The read above is only a friendly early answer. The debit itself is a
    // conditional update inside the transaction (see points.ts), so two parallel
    // redeems of the same reward cannot both pass and drive points negative.
    const result = await db
      .$transaction(async (tx) => {
        const updatedUser = await spendPointsInTx(tx, user.id, reward.pointsCost);
        const redemption = await tx.redemption.create({
          data: { userId: user.id, rewardId: reward.id, code },
        });
        return { updatedUser, redemption };
      })
      .catch((error: unknown) => {
        if (error instanceof InsufficientPointsError) return null;
        throw error;
      });
    if (!result) return reply.code(400).send({ error: 'insufficient_points' });

    return {
      user: publicUser(result.updatedUser),
      redemption: {
        id: result.redemption.id,
        code: result.redemption.code,
        title: reward.title,
        pointsCost: reward.pointsCost,
        createdAt: result.redemption.createdAt.toISOString(),
      },
    };
  });

  app.get('/wallet', { preHandler: app.authed }, async (request) => {
    const [user, transactions] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: request.user.sub } }),
      db.walletTransaction.findMany({
        where: { userId: request.user.sub },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    return {
      balanceCents: user.balanceCents,
      points: user.points,
      transactions: transactions.map((t) => ({
        id: t.id,
        kind: t.kind,
        amountCents: t.amountCents,
        note: t.note,
        createdAt: t.createdAt.toISOString(),
      })),
    };
  });

  app.post('/wallet/topup', { preHandler: app.authed }, async (request, reply) => {
    // Crediting balance with no payment taken. Off unless a demo run turns it on;
    // the app hides the button from `/health.wallet.topUp`.
    if (!walletTopUpEnabled()) {
      return reply.code(503).send({ error: 'wallet_topup_unavailable' });
    }
    const parsed = z
      .object({ amountCents: z.number().int().min(100).max(50000) })
      .safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_amount' });

    const { amountCents } = parsed.data;
    const user = await db.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: request.user.sub },
        data: { balanceCents: { increment: amountCents } },
      });
      await tx.walletTransaction.create({
        data: {
          userId: updated.id,
          kind: 'TOPUP',
          amountCents,
          note: 'Wallet top up',
        },
      });
      return updated;
    });

    return { balanceCents: user.balanceCents, points: user.points };
  });
};

export default loyaltyRoutes;
