import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { db } from '../db';
import { computeTotals, pointsFor } from '../money';
import { hoursEnforced, storeStatus } from '../hours';
import { advanceEnabled } from '../demo';
import { publish, subscribe } from '../realtime';
import { notifyOrder } from '../notify';
import { CANCELLABLE, DELIVERY_FLOW, PICKUP_FLOW } from '../flow';
import { cancelOrderInTx, TooLateToCancelError } from '../cancel';
import { announceOrder, announceOrderUpdate } from '../telegram';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/// Thrown inside the order transaction when the conditional wallet debit finds
/// insufficient funds (a concurrent order spent the balance first).
class InsufficientBalanceError extends Error {}

/** Prisma's unique-constraint violation. Signals an idempotent replay lost the race. */
function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002';
}

type OrderRow = {
  id: string;
  code: string;
  mode: string;
  status: string;
  subtotalCents: number;
  deliveryFeeCents: number;
  taxCents: number;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  address: string | null;
  note: string | null;
  paidWithBalance: boolean;
  createdAt: Date;
  updatedAt: Date;
  store: { id: string; name: string; city: string; address: string };
  items: {
    id: string;
    menuItemId: string;
    nameSnapshot: string;
    unitPriceCents: number;
    quantity: number;
    note: string | null;
  }[];
};

function serializeOrder(order: OrderRow) {
  return {
    id: order.id,
    code: order.code,
    mode: order.mode,
    status: order.status,
    subtotalCents: order.subtotalCents,
    deliveryFeeCents: order.deliveryFeeCents,
    taxCents: order.taxCents,
    totalCents: order.totalCents,
    contactName: order.contactName,
    contactPhone: order.contactPhone,
    address: order.address,
    note: order.note,
    paidWithBalance: order.paidWithBalance,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    store: order.store,
    items: order.items.map((i) => ({
      id: i.id,
      menuItemId: i.menuItemId,
      name: i.nameSnapshot,
      unitPriceCents: i.unitPriceCents,
      quantity: i.quantity,
      note: i.note,
    })),
  };
}

async function allocateCode(prefix: string, exists: (code: string) => Promise<boolean>) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix = Array.from(
      { length: 6 },
      () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
    ).join('');
    const code = `${prefix}-${suffix}`;
    if (!(await exists(code))) return code;
  }
  throw new Error('could not allocate a unique code');
}

const orderRoutes: FastifyPluginAsync = async (app) => {
  /**
   * Live order feed (Server-Sent Events). One stream per signed-in app; any
   * status change written by the kitchen arrives without the client polling.
   */
  app.get('/orders/stream', { preHandler: app.authed }, async (request, reply) => {
    const userId = request.user.sub;

    // Take the socket away from Fastify: this response never ends by itself.
    reply.hijack();
    // @fastify/cors answers the preflight, but it cannot add headers to a
    // hijacked response — the socket bypasses the normal reply path. Without
    // this the browser blocks the stream with a CORS error and live updates
    // silently never arrive. Mirrors the allowlist used for CORS_ORIGINS.
    const allowed = process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
      : null;
    const requestOrigin = request.headers.origin;
    const allowOrigin = allowed
      ? allowed.includes(requestOrigin ?? '') ? requestOrigin! : allowed[0]
      : (requestOrigin ?? '*');

    reply.raw.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
      'access-control-allow-origin': allowOrigin,
      vary: 'Origin',
    });
    reply.raw.write(': connected\n\n');

    const send = (event: { type: string; order: unknown }) => {
      reply.raw.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    };
    const unsubscribe = subscribe(userId, send);

    // Comment frames keep proxies and mobile radios from dropping an idle stream.
    const heartbeat = setInterval(() => reply.raw.write(': ping\n\n'), 15000);

    const close = () => {
      clearInterval(heartbeat);
      unsubscribe();
      reply.raw.end();
    };
    request.raw.on('close', close);
    request.raw.on('error', close);
  });

  app.get('/orders', { preHandler: app.authed }, async (request) => {
    const orders = await db.order.findMany({
      where: { userId: request.user.sub },
      orderBy: { createdAt: 'desc' },
      include: { items: true, store: true },
    });
    return { orders: orders.map((o) => serializeOrder(o as OrderRow)) };
  });

  app.get('/orders/:id', { preHandler: app.authed }, async (request, reply) => {
    const parsed = z.object({ id: z.string() }).safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const order = await db.order.findFirst({
      where: { id: parsed.data.id, userId: request.user.sub },
      include: { items: true, store: true },
    });
    if (!order) return reply.code(404).send({ error: 'not_found' });
    return { order: serializeOrder(order as OrderRow) };
  });

  app.post('/orders', { preHandler: app.authed }, async (request, reply) => {
    const parsed = z
      .object({
        mode: z.enum(['PICKUP', 'DELIVERY']),
        storeId: z.string().min(1),
        contactName: z.string().min(1).max(80),
        contactPhone: z.string().min(6).max(24),
        address: z.string().max(200).optional(),
        note: z.string().max(300).optional(),
        payWithBalance: z.boolean().optional(),
        items: z
          .array(
            z.object({
              menuItemId: z.string().min(1),
              quantity: z.number().int().min(1).max(20),
              note: z.string().max(200).optional(),
            }),
          )
          .min(1)
          .max(40),
      })
      .safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_request', detail: parsed.error.issues });
    }
    const body = parsed.data;
    const userId = request.user.sub;

    // Idempotency: a retried POST (flaky network, rebuild, double submit) must
    // return the order that already exists instead of creating and charging a
    // second time. Checked before the hours guard so a replay after closing
    // time still answers with the real order.
    const rawKey = request.headers['idempotency-key'];
    const idempotencyKey = Array.isArray(rawKey) ? rawKey[0] : rawKey;
    if (idempotencyKey !== undefined && (idempotencyKey.length < 8 || idempotencyKey.length > 100)) {
      return reply.code(400).send({ error: 'invalid_idempotency_key' });
    }
    const replay = async () =>
      db.order.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey: idempotencyKey! } },
        include: { items: true, store: true },
      });
    if (idempotencyKey) {
      const existing = await replay();
      if (existing) {
        return reply.code(200).send({ order: serializeOrder(existing as OrderRow), replayed: true });
      }
    }

    const store = await db.store.findUnique({ where: { id: body.storeId } });
    if (!store) return reply.code(400).send({ error: 'unknown_store' });

    // Nobody is in the kitchen at 03:00 — the branch's own hours decide, not the
    // client. Display copy (store.hours) is never parsed; see src/hours.ts.
    if (hoursEnforced()) {
      const status = storeStatus(store);
      if (!status.acceptingOrders) {
        return reply.code(400).send({
          error: 'store_closed',
          reason: status.reason,
          opensAt: status.opensAt,
          closesAt: status.closesAt,
          lastOrderAt: status.lastOrderAt,
        });
      }
    }

    if (body.mode === 'DELIVERY' && !body.address?.trim()) {
      return reply.code(400).send({ error: 'address_required' });
    }

    // Prices always come from the database — never from the client payload.
    const ids = [...new Set(body.items.map((i) => i.menuItemId))];
    const priced = await db.menuItem.findMany({ where: { id: { in: ids }, available: true } });
    if (priced.length !== ids.length) return reply.code(400).send({ error: 'item_unavailable' });
    // Price 0 marks "price on request" (items the website lists without a price).
    // They must be quoted at the counter, never ordered at zero.
    if (priced.some((item) => item.priceCents === 0)) {
      return reply.code(400).send({ error: 'price_on_request' });
    }

    const lines = body.items.map((line) => {
      const item = priced.find((p) => p.id === line.menuItemId)!;
      return {
        menuItemId: item.id,
        nameSnapshot: item.name,
        unitPriceCents: item.priceCents,
        quantity: line.quantity,
        note: line.note ?? null,
      };
    });

    const subtotalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const totals = computeTotals(subtotalCents, body.mode);
    const payWithBalance = body.payWithBalance === true;

    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) return reply.code(401).send({ error: 'unauthorized' });
    // Fast path for a good error message. The authoritative check is the
    // conditional debit inside the transaction: this read is outside it, so two
    // concurrent orders could both pass here (TOCTOU).
    if (payWithBalance && user.balanceCents < totals.totalCents) {
      return reply.code(400).send({ error: 'insufficient_balance' });
    }

    const code = await allocateCode('SC', async (candidate) => {
      const clash = await db.order.findUnique({ where: { code: candidate } });
      return clash !== null;
    });
    const earned = pointsFor(totals.totalCents);

    let created: OrderRow | null = null;
    try {
      created = (await db.$transaction(async (tx) => {
        const order = await tx.order.create({
          data: {
            code,
            userId,
            storeId: body.storeId,
            mode: body.mode,
            status: 'CONFIRMED',
            ...totals,
            contactName: body.contactName.trim(),
            contactPhone: body.contactPhone.trim(),
            address: body.mode === 'DELIVERY' ? body.address?.trim() : null,
            note: body.note?.trim() || null,
            paidWithBalance: payWithBalance,
            idempotencyKey: idempotencyKey || null,
            items: { create: lines },
          },
        });

        if (payWithBalance) {
          // Atomic conditional debit: the where clause re-checks the balance
          // inside the transaction, so a concurrent order cannot overdraw it.
          const debited = await tx.user.updateMany({
            where: { id: userId, balanceCents: { gte: totals.totalCents } },
            data: {
              balanceCents: { decrement: totals.totalCents },
              points: { increment: earned },
            },
          });
          if (debited.count === 0) throw new InsufficientBalanceError();
          await tx.walletTransaction.create({
            data: {
              userId,
              kind: 'PAYMENT',
              amountCents: -totals.totalCents,
              note: `Order ${code}`,
            },
          });
        } else {
          await tx.user.update({ where: { id: userId }, data: { points: { increment: earned } } });
        }

        return tx.order.findUniqueOrThrow({
          where: { id: order.id },
          include: { items: true, store: true },
        });
      })) as OrderRow;
    } catch (error) {
      if (error instanceof InsufficientBalanceError) {
        return reply.code(400).send({ error: 'insufficient_balance' });
      }
      // Two requests with the same key raced past the replay check above; the
      // unique index caught one. That request's transaction rolled back, so no
      // money moved — answer with the order that won.
      if (idempotencyKey && isUniqueViolation(error)) {
        const existing = await replay();
        if (existing) {
          return reply
            .code(200)
            .send({ order: serializeOrder(existing as OrderRow), replayed: true });
        }
      }
      throw error;
    }

    if (!created) return reply.code(500).send({ error: 'order_not_created' });
    const payload = serializeOrder(created);
    publish(userId, { type: 'order.created', order: payload });
    // Staff see the order in Telegram with a "start preparing" button. If the
    // bot is down the order still exists, so this must not become an unhandled
    // rejection.
    void announceOrder(created.id).catch((error: unknown) => {
      request.log.warn({ err: error }, 'telegram announcement failed');
    });
    return reply.code(201).send({ order: payload });
  });

  /**
   * Demo-only kitchen simulator: moves the order one step along its flow so the
   * tracking UI can be exercised without a back-of-house app.
   *
   * Off by default. It authenticates with the *customer's* token and moves their
   * own order, so leaving it open would let a customer declare food ready. Staff
   * do this from the Telegram card, which calls advance() in-process.
   */
  app.post('/orders/:id/advance', { preHandler: app.authed }, async (request, reply) => {
    if (!advanceEnabled()) return reply.code(404).send({ error: 'not_found' });

    const parsed = z.object({ id: z.string() }).safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const order = await db.order.findFirst({
      where: { id: parsed.data.id, userId: request.user.sub },
    });
    if (!order) return reply.code(404).send({ error: 'not_found' });

    const flow = order.mode === 'DELIVERY' ? DELIVERY_FLOW : PICKUP_FLOW;
    const index = (flow as readonly string[]).indexOf(order.status);
    if (index === -1 || index === flow.length - 1) {
      return reply.code(400).send({ error: 'order_finished' });
    }

    const updated = await db.order.update({
      where: { id: order.id },
      data: { status: flow[index + 1] },
      include: { items: true, store: true },
    });
    const payload = serializeOrder(updated as OrderRow);
    notifyOrder(order.userId, payload);
    return { order: payload };
  });

  app.post('/orders/:id/cancel', { preHandler: app.authed }, async (request, reply) => {
    const parsed = z.object({ id: z.string() }).safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const order = await db.order.findFirst({
      where: { id: parsed.data.id, userId: request.user.sub },
    });
    if (!order) return reply.code(404).send({ error: 'not_found' });
    if (!CANCELLABLE.includes(order.status)) {
      return reply.code(400).send({ error: 'too_late_to_cancel' });
    }

    // The status flip is claimed inside the transaction (see cancel.ts), so two
    // concurrent cancels cannot both refund: the loser gets count === 0 and
    // moves no money. The check above is only the friendly early answer.
    const updated = await db
      .$transaction((tx) => cancelOrderInTx(tx, order))
      .catch((error: unknown) => {
        if (error instanceof TooLateToCancelError) return null;
        throw error;
      });
    if (!updated) return reply.code(400).send({ error: 'too_late_to_cancel' });

    const payload = serializeOrder(updated as OrderRow);
    notifyOrder(order.userId, payload, 'order.cancelled');
    // The staff card still carries a live "Start preparing" button, so the
    // kitchen has to hear about this too. Best effort: the cancel is already
    // committed and must not fail because Telegram is down.
    void announceOrderUpdate(updated.id).catch((error: unknown) => {
      request.log.warn({ err: error }, 'telegram cancel update failed');
    });
    return { order: payload };
  });
};

export default orderRoutes;
