import type { FastifyPluginAsync } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db';
import { requireGlobalManager } from '../adminAuth';
import {
  ART_INTENSITIES,
  ART_MOTIFS,
  ART_PAGES,
  ART_PLACEMENTS,
  liveArtWhere,
  normaliseWindow,
  pageKeyFor,
  parsePlacements,
  serialisePlacements,
} from '../pageArt';

/**
 * Page art: seasonal and holiday decorations managed from the admin panel.
 *
 * The public route is read-only and applies the same rules the panel previews:
 * enabled, scoped to the requested page, and inside its date window. The write
 * routes live under /admin and are token-guarded like the rest of the panel, so
 * nothing on the storefront can change what the site displays.
 *
 * `motif` is a key into the frontend's vector library, not an image URL. That is
 * what keeps the decorations on-brand and impossible to break from the panel.
 */

const artId = () => `art_${randomUUID().replace(/-/g, '').slice(0, 8)}`;

const artBody = z.object({
  title: z.string().trim().min(1).max(60),
  motif: z.enum(ART_MOTIFS),
  page: z.enum(ART_PAGES),
  // One event usually declares several placements; every one draws the same
  // motif, which is what makes it read as a single decoration.
  placements: z.array(z.enum(ART_PLACEMENTS)).min(1).max(ART_PLACEMENTS.length),
  intensity: z.enum(ART_INTENSITIES),
  startsAt: z.coerce.date().nullable().optional(),
  endsAt: z.coerce.date().nullable().optional(),
  enabled: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

export const artRoutes: FastifyPluginAsync = async (app) => {
  // ---------- Public ----------
  /** Active decorations for one page. Never leaks disabled or expired rows. */
  app.get('/page-art', async (request, reply) => {
    const parsed = z.object({ page: z.string().max(40).optional() }).safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    const page = pageKeyFor(parsed.data.page ?? 'home');

    const art = await db.pageArt.findMany({
      where: liveArtWhere(page),
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        motif: true,
        placements: true,
        intensity: true,
        page: true,
      },
    });
    // The response carries no title/window: the storefront only needs to draw.
    // Placements go out as an array so the client never parses the stored form.
    return {
      page,
      art: art.map((row) => ({ ...row, placements: parsePlacements(row.placements) })),
    };
  });

  // ---------- Admin ----------
  app.get('/admin/page-art', { preHandler: requireGlobalManager }, async () => {
    const art = await db.pageArt.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
    return { art: art.map((row) => ({ ...row, placements: parsePlacements(row.placements) })) };
  });

  app.post('/admin/page-art', { preHandler: requireGlobalManager }, async (request, reply) => {
    const parsed = artBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', issues: parsed.error.issues });

    const window = normaliseWindow({ startsAt: parsed.data.startsAt ?? null, endsAt: parsed.data.endsAt ?? null });
    if (!window.ok) return reply.code(400).send({ error: window.error });

    const art = await db.pageArt.create({
      data: {
        id: artId(),
        title: parsed.data.title,
        motif: parsed.data.motif,
        page: parsed.data.page,
        placements: serialisePlacements(parsed.data.placements),
        intensity: parsed.data.intensity,
        startsAt: window.value.startsAt,
        endsAt: window.value.endsAt,
        enabled: parsed.data.enabled ?? true,
        sortOrder: parsed.data.sortOrder ?? 0,
      },
    });
    return reply.code(201).send({ art: { ...art, placements: parsePlacements(art.placements) } });
  });

  app.patch('/admin/page-art/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string().max(60) }).safeParse(request.params);
    const parsed = artBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) {
      return reply.code(400).send({ error: 'invalid_request', issues: parsed.success ? undefined : parsed.error.issues });
    }

    const existing = await db.pageArt.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    // A half window is worse than none: validating the patch against the stored
    // value keeps "clear the end date" from leaving an unshowable row behind.
    const startsAt = 'startsAt' in parsed.data ? parsed.data.startsAt ?? null : existing.startsAt;
    const endsAt = 'endsAt' in parsed.data ? parsed.data.endsAt ?? null : existing.endsAt;
    const window = normaliseWindow({ startsAt, endsAt });
    if (!window.ok) return reply.code(400).send({ error: window.error });

    const { placements, ...rest } = parsed.data;
    const art = await db.pageArt.update({
      where: { id: existing.id },
      data: {
        ...rest,
        ...(placements ? { placements: serialisePlacements(placements) } : {}),
        startsAt: window.value.startsAt,
        endsAt: window.value.endsAt,
      },
    });
    return { art: { ...art, placements: parsePlacements(art.placements) } };
  });

  app.delete('/admin/page-art/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string().max(60) }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    try {
      await db.pageArt.delete({ where: { id: params.data.id } });
    } catch {
      return reply.code(404).send({ error: 'not_found' });
    }
    return { ok: true };
  });
};

export default artRoutes;
