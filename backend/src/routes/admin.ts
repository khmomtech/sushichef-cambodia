import type { FastifyPluginAsync } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db';
import { adminEnabled, requireAdmin, tokenIsValid } from '../adminAuth';
import { CANCELLABLE, flowFor } from '../flow';
import { cancelOrderInTx, TooLateToCancelError } from '../cancel';
import { notifyOrder } from '../notify';

/**
 * Admin surface: everything the storefront displays, made editable.
 *
 * The public API in routes/menu.ts stays read-only and unchanged — the panel is
 * a separate, token-guarded prefix so no request from the storefront can write.
 *
 * Ids are supplied by this module rather than by Prisma defaults because the
 * Store/Category/MenuItem models declare `id String @id` with no default. New
 * records follow the existing shape (`cat_<slug>`, `item_<random>`).
 */

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'category';

const itemId = () => `item_${randomUUID().replace(/-/g, '').slice(0, 8)}`;

const categoryBody = z.object({
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().max(40).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

const storeBody = z.object({
  name: z.string().trim().min(1).max(60),
  city: z.string().trim().min(1).max(60),
  address: z.string().trim().min(1).max(200),
  phone: z.string().trim().max(40).nullable().optional(),
  hours: z.string().trim().max(80).nullable().optional(),
  openMinutes: z.number().int().min(0).max(1440),
  closeMinutes: z.number().int().min(0).max(1440),
  lastOrderMinutes: z.number().int().min(0).max(1440),
  // Optional map position; null clears it.
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  isDefault: z.boolean().optional(),
});

const itemBody = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400),
  priceCents: z.number().int().min(0).max(10_000_000),
  categoryId: z.string().min(1),
  pieces: z.number().int().min(0).max(999).nullable().optional(),
  imageKey: z.string().trim().max(40).optional(),
  // Either a mirrored path on this API (`/menu/sn9.png`) or an absolute
  // http(s) URL. Nothing else: a stray scheme or a data: URI would render as a
  // broken image on the storefront, and the panel is the only writer.
  imageUrl: z
    .string()
    .trim()
    .max(400)
    .nullable()
    .optional()
    .refine((value) => value == null || value === '' || /^\/[^\s]*$/.test(value) || /^https?:\/\/[^\s]+$/i.test(value), {
      message: 'image_url_must_be_path_or_https',
    }),
  available: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

type ItemRow = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  pieces: number | null;
  imageKey: string;
  imageUrl: string | null;
  available: boolean;
  sortOrder: number;
  categoryId: string;
  category?: { id: string; name: string; slug: string };
};

const toItem = (item: ItemRow) => ({
  id: item.id,
  name: item.name,
  description: item.description,
  priceCents: item.priceCents,
  pieces: item.pieces,
  imageKey: item.imageKey,
  imageUrl: item.imageUrl,
  available: item.available,
  sortOrder: item.sortOrder,
  categoryId: item.categoryId,
  category: item.category
    ? { id: item.category.id, name: item.category.name, slug: item.category.slug }
    : undefined,
});

const adminRoutes: FastifyPluginAsync = async (app) => {
  /**
   * Unauthenticated on purpose: the panel needs to distinguish "disabled" from
   * "wrong token" before it has a token to send.
   */
  app.get('/admin/session', async (request) => ({
    enabled: adminEnabled(),
    authenticated: tokenIsValid((request.headers as any)['x-admin-token']),
  }));

  app.get('/admin/summary', { preHandler: requireAdmin }, async () => {
    const [categories, items, available, stores, orders, openOrders] = await Promise.all([
      db.category.count(),
      db.menuItem.count(),
      db.menuItem.count({ where: { available: true } }),
      db.store.count(),
      db.order.count(),
      db.order.count({ where: { status: { in: ['CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'] } } }),
    ]);
    return { categories, items, available, stores, orders, openOrders };
  });

  // ---------- Categories ----------
  app.get('/admin/categories', { preHandler: requireAdmin }, async () => {
    const categories = await db.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { items: true } } },
    });
    return {
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        sortOrder: c.sortOrder,
        itemCount: c._count.items,
      })),
    };
  });

  app.post('/admin/categories', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = categoryBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', issues: parsed.error.issues });

    const slug = slugify(parsed.data.slug || parsed.data.name);
    const clash = await db.category.findUnique({ where: { slug } });
    if (clash) return reply.code(409).send({ error: 'slug_taken' });

    const category = await db.category.create({
      data: {
        id: `cat_${slug}`,
        name: parsed.data.name,
        slug,
        sortOrder: parsed.data.sortOrder ?? 0,
      },
    });
    return reply.code(201).send({ category });
  });

  app.patch('/admin/categories/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = categoryBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const existing = await db.category.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    // Renaming is allowed; changing the slug would break /menu?category=<slug>
    // links people may have saved, so the slug only moves when explicitly sent.
    const data: { name?: string; slug?: string; sortOrder?: number } = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.sortOrder !== undefined) data.sortOrder = parsed.data.sortOrder;
    if (parsed.data.slug !== undefined) {
      const slug = slugify(parsed.data.slug);
      if (slug !== existing.slug) {
        const clash = await db.category.findUnique({ where: { slug } });
        if (clash) return reply.code(409).send({ error: 'slug_taken' });
      }
      data.slug = slug;
    }

    const category = await db.category.update({ where: { id: existing.id }, data });
    return { category };
  });

  app.delete('/admin/categories/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    const items = await db.menuItem.count({ where: { categoryId: params.data.id } });
    // Deleting the category would cascade into dishes that appear on invoices,
    // so it is refused rather than silently emptying it.
    if (items > 0) return reply.code(409).send({ error: 'category_not_empty', items });

    try {
      await db.category.delete({ where: { id: params.data.id } });
    } catch {
      return reply.code(404).send({ error: 'not_found' });
    }
    return { ok: true };
  });

  // ---------- Menu items ----------
  app.get('/admin/items', { preHandler: requireAdmin }, async (request) => {
    const parsed = z
      .object({ categoryId: z.string().optional(), q: z.string().max(80).optional() })
      .safeParse(request.query);
    const filters = parsed.success ? parsed.data : {};

    const items = await db.menuItem.findMany({
      where: {
        ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(filters.q ? { name: { contains: filters.q } } : {}),
      },
      orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { name: 'asc' }],
      include: { category: true },
    });
    return { items: items.map(toItem) };
  });

  app.post('/admin/items', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = itemBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', issues: parsed.error.issues });

    const category = await db.category.findUnique({ where: { id: parsed.data.categoryId } });
    if (!category) return reply.code(400).send({ error: 'unknown_category' });

    const item = await db.menuItem.create({
      data: {
        id: itemId(),
        name: parsed.data.name,
        description: parsed.data.description,
        priceCents: parsed.data.priceCents,
        pieces: parsed.data.pieces ?? null,
        imageKey: parsed.data.imageKey ?? 'sushi',
        imageUrl: parsed.data.imageUrl ?? null,
        available: parsed.data.available ?? true,
        sortOrder: parsed.data.sortOrder ?? 0,
        categoryId: parsed.data.categoryId,
      },
      include: { category: true },
    });
    return reply.code(201).send({ item: toItem(item) });
  });

  app.patch('/admin/items/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = itemBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const existing = await db.menuItem.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    if (parsed.data.categoryId) {
      const category = await db.category.findUnique({ where: { id: parsed.data.categoryId } });
      if (!category) return reply.code(400).send({ error: 'unknown_category' });
    }

    const item = await db.menuItem.update({
      where: { id: existing.id },
      data: parsed.data,
      include: { category: true },
    });
    return { item: toItem(item) };
  });

  app.delete('/admin/items/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    const used = await db.orderItem.count({ where: { menuItemId: params.data.id } });
    // Orders keep a price snapshot, but the row still points at the dish. Rather
    // than break history, hide it from the menu (`available = false`).
    if (used > 0) return reply.code(409).send({ error: 'item_in_orders', orderItems: used });

    try {
      await db.menuItem.delete({ where: { id: params.data.id } });
    } catch {
      return reply.code(404).send({ error: 'not_found' });
    }
    return { ok: true };
  });

  // ---------- Stores ----------
  app.get('/admin/stores', { preHandler: requireAdmin }, async () => {
    const stores = await db.store.findMany({ orderBy: [{ isDefault: 'desc' }, { name: 'asc' }] });
    return { stores };
  });

  app.post('/admin/stores', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = storeBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', issues: parsed.error.issues });

    const store = await db.$transaction(async (tx) => {
      // Only one default at a time; the storefront uses it when the customer has
      // not chosen a branch yet.
      if (parsed.data.isDefault) await tx.store.updateMany({ data: { isDefault: false } });
      return tx.store.create({
        data: {
          id: randomUUID().replace(/-/g, '').slice(0, 10),
          name: parsed.data.name,
          city: parsed.data.city,
          address: parsed.data.address,
          phone: parsed.data.phone ?? null,
          hours: parsed.data.hours ?? null,
          openMinutes: parsed.data.openMinutes,
          closeMinutes: parsed.data.closeMinutes,
          lastOrderMinutes: parsed.data.lastOrderMinutes,
          lat: parsed.data.lat ?? null,
          lng: parsed.data.lng ?? null,
          isDefault: parsed.data.isDefault ?? false,
        },
      });
    });
    return reply.code(201).send({ store });
  });

  app.patch('/admin/stores/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = storeBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const existing = await db.store.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    // Half a pin is worse than none: the map needs both numbers, so a patch has
    // to clear or set them together rather than inheriting the other side.
    if('lat' in parsed.data || 'lng' in parsed.data){
      const lat = 'lat' in parsed.data ? parsed.data.lat : existing.lat;
      const lng = 'lng' in parsed.data ? parsed.data.lng : existing.lng;
      if((lat === null) !== (lng === null)){
        return reply.code(400).send({ error: 'incomplete_coordinates' });
      }
    }

    const store = await db.$transaction(async (tx) => {
      if (parsed.data.isDefault) {
        await tx.store.updateMany({ where: { id: { not: existing.id } }, data: { isDefault: false } });
      }
      return tx.store.update({ where: { id: existing.id }, data: parsed.data });
    });
    return { store };
  });

  app.delete('/admin/stores/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    const orders = await db.order.count({ where: { storeId: params.data.id } });
    if (orders > 0) return reply.code(409).send({ error: 'store_has_orders', orders });

    try {
      await db.store.delete({ where: { id: params.data.id } });
    } catch {
      return reply.code(404).send({ error: 'not_found' });
    }
    return { ok: true };
  });

  // ---------- Orders ----------
  app.get('/admin/orders', { preHandler: requireAdmin }, async (request) => {
    const parsed = z
      .object({
        status: z.string().max(20).optional(),
        limit: z.coerce.number().int().min(1).max(200).optional(),
      })
      .safeParse(request.query);
    const filters = parsed.success ? parsed.data : {};

    const orders = await db.order.findMany({
      where: { ...(filters.status ? { status: filters.status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: filters.limit ?? 50,
      include: { items: true, store: { select: { id: true, name: true } } },
    });

    return {
      orders: orders.map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        mode: o.mode,
        totalCents: o.totalCents,
        contactName: o.contactName,
        contactPhone: o.contactPhone,
        address: o.address,
        note: o.note,
        createdAt: o.createdAt,
        store: o.store,
        items: o.items.map((i) => ({
          name: i.nameSnapshot,
          quantity: i.quantity,
          unitPriceCents: i.unitPriceCents,
        })),
      })),
    };
  });

  app.post('/admin/orders/:id/status', { preHandler: requireAdmin }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = z.object({ status: z.string().min(1).max(20) }).safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const order = await db.order.findUnique({ where: { id: params.data.id } });
    if (!order) return reply.code(404).send({ error: 'not_found' });

    const wanted = parsed.data.status;
    const flow = flowFor(order.mode) as readonly string[];
    if (wanted === 'CANCELLED') {
      if (!CANCELLABLE.includes(order.status)) return reply.code(400).send({ error: 'too_late_to_cancel' });
      // A cancel is the one transition that moves money and points, so it goes
      // through the same guarded path as the customer route (see cancel.ts).
      // The panel used to write the status on its own, which left wallet-paid
      // orders unrefunded and their points in place.
      const cancelled = await db
        .$transaction((tx) => cancelOrderInTx(tx, order))
        .catch((error: unknown) => {
          if (error instanceof TooLateToCancelError) return null;
          throw error;
        });
      if (!cancelled) return reply.code(400).send({ error: 'too_late_to_cancel' });
      notifyOrder(order.userId, {
        id: cancelled.id,
        code: cancelled.code,
        status: cancelled.status,
        mode: cancelled.mode,
      });
      return {
        order: { id: cancelled.id, code: cancelled.code, status: cancelled.status, mode: cancelled.mode },
      };
    }
    if (!flow.includes(wanted)) {
      return reply.code(400).send({ error: 'invalid_status_for_mode', allowed: flow });
    }

    const updated = await db.order.update({ where: { id: order.id }, data: { status: wanted } });
    // Same fan-out as a staff button press: open app (SSE) and closed app (FCM).
    notifyOrder(order.userId, {
      id: updated.id,
      code: updated.code,
      status: updated.status,
      mode: updated.mode,
    });
    return { order: { id: updated.id, code: updated.code, status: updated.status, mode: updated.mode } };
  });
};

export default adminRoutes;
