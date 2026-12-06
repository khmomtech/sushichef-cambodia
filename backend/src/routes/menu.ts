import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { db } from '../db';
import { hoursEnforced, storeStatus } from '../hours';

function toMenuItem(item: {
  id: string;
  name: string;
  description: string;
  nameKm: string | null;
  descriptionKm: string | null;
  priceCents: number;
  pieces: number | null;
  imageKey: string;
  imageUrl: string | null;
  available: boolean;
  category: { id: string; name: string; nameKm: string | null; slug: string };
}) {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    // Both languages travel together rather than behind a `?lang=` switch: the
    // row is small, every client already caches the menu, and a client that
    // switches language should not have to refetch. Null means "not translated
    // yet" — a client must fall back, never render a blank name.
    nameKm: item.nameKm,
    descriptionKm: item.descriptionKm,
    priceCents: item.priceCents,
    pieces: item.pieces,
    imageKey: item.imageKey,
    imageUrl: item.imageUrl,
    available: item.available,
    category: { id: item.category.id, name: item.category.name, nameKm: item.category.nameKm, slug: item.category.slug },
  };
}

const menuRoutes: FastifyPluginAsync = async (app) => {
  app.get('/stores', async () => {
    const stores = await db.store.findMany({ orderBy: [{ isDefault: 'desc' }, { name: 'asc' }] });
    const enforced = hoursEnforced();
    return {
      stores: stores.map((s) => {
        const status = storeStatus(s);
        return {
          id: s.id,
          name: s.name,
          // Khmer label and address for the branch tiles; the client falls back
          // per field.
          nameKm: s.nameKm,
          addressKm: s.addressKm,
          city: s.city,
          address: s.address,
          phone: s.phone,
          hours: s.hours,
          // Null when the branch has no verified position; the site shows no
          // pin rather than a pin somewhere approximate.
          lat: s.lat,
          lng: s.lng,
          isDefault: s.isDefault,
          // Live state so the app can show "Closed · opens 11:00" instead of
          // letting the customer fill a cart at 02:00.
          isOpen: status.open,
          acceptingOrders: enforced ? status.acceptingOrders : true,
          opensAt: status.opensAt,
          closesAt: status.closesAt,
          lastOrderAt: status.lastOrderAt,
        };
      }),
    };
  });

  app.get('/menu', async (request) => {
    const parsed = z
      .object({ category: z.string().max(40).optional(), q: z.string().max(80).optional() })
      .safeParse(request.query);
    const category = parsed.success ? parsed.data.category : undefined;
    const q = parsed.success && parsed.data.q ? parsed.data.q.trim() : undefined;

    const [categories, items] = await Promise.all([
      db.category.findMany({ orderBy: { sortOrder: 'asc' } }),
      db.menuItem.findMany({
        where: {
          available: true,
          ...(category ? { category: { slug: category } } : {}),
          // Khmer copy is searchable too — a Khmer-typing customer should not
          // have to spell the dish the way the English menu does.
          ...(q
            ? {
                OR: [
                  { name: { contains: q } },
                  { description: { contains: q } },
                  { nameKm: { contains: q } },
                  { descriptionKm: { contains: q } },
                ],
              }
            : {}),
        },
        // Category order drives the listing order, not the raw cuid — otherwise
        // the menu reads Appetizers → Dessert → Drinks → Nigiri…
        orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
        include: { category: true },
      }),
    ]);

    return {
      categories: categories.map((c) => ({ id: c.id, name: c.name, nameKm: c.nameKm, slug: c.slug })),
      items: items.map(toMenuItem),
    };
  });

  app.get('/menu/:id', async (request, reply) => {
    const parsed = z.object({ id: z.string() }).safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const item = await db.menuItem.findUnique({
      where: { id: parsed.data.id },
      include: { category: true },
    });
    if (!item) return reply.code(404).send({ error: 'not_found' });
    return { item: toMenuItem(item) };
  });
};

export default menuRoutes;
