import type { FastifyPluginAsync } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db';
import { requireManager } from '../adminAuth';

/**
 * Homepage hero slides.
 *
 * The storefront used to hardcode three slides in HomePage.tsx — a headline
 * change was a code change and a deploy. Text lives here now; the photo is a
 * path under /branding/ (or any absolute URL) so swapping it is an upload.
 *
 * Read is public because the shop window is public. Writing is MANAGER-only:
 * the hero is site-wide, not a branch concern, and a staff login should not be
 * able to change what every customer sees first.
 */

const LAYOUTS = ['split', 'cover', 'brand'] as const;

const slideBody = z.object({
  layout: z.enum(LAYOUTS),
  eyebrow: z.string().trim().min(1).max(120),
  // One headline line per line — the storefront splits each line into words for
  // the reveal, so newlines are meaningful, not decoration.
  title: z.string().trim().min(1).max(200),
  copy: z.string().trim().min(1).max(600),
  image: z.string().trim().max(300).nullish(),
  imageAlt: z.string().trim().max(200).nullish(),
  primaryLabel: z.string().trim().min(1).max(60),
  primaryTo: z.string().trim().min(1).max(120),
  secondaryLabel: z.string().trim().max(60).nullish(),
  secondaryTo: z.string().trim().max(120).nullish(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

type Slide = Awaited<ReturnType<typeof db.heroSlide.findFirstOrThrow>>;

const view = (slide: Slide) => ({
  id: slide.id,
  layout: slide.layout,
  eyebrow: slide.eyebrow,
  title: slide.title,
  copy: slide.copy,
  image: slide.image,
  imageAlt: slide.imageAlt,
  primaryLabel: slide.primaryLabel,
  primaryTo: slide.primaryTo,
  secondaryLabel: slide.secondaryLabel,
  secondaryTo: slide.secondaryTo,
  active: slide.active,
  sortOrder: slide.sortOrder,
  updatedAt: slide.updatedAt.toISOString(),
});

/** Both links are a pair: half a button is a dead end on the homepage. */
function linkProblem(data: { secondaryLabel?: string | null; secondaryTo?: string | null }) {
  const label = data.secondaryLabel?.trim() ?? '';
  const to = data.secondaryTo?.trim() ?? '';
  if (label && !to) return 'secondary_link_incomplete' as const;
  if (!label && to) return 'secondary_link_incomplete' as const;
  return null;
}

const slidesRoutes: FastifyPluginAsync = async (app) => {
  app.get('/hero-slides', async () => {
    const slides = await db.heroSlide.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return { slides: slides.map(view) };
  });

  app.get('/admin/hero-slides', { preHandler: requireManager }, async () => {
    const slides = await db.heroSlide.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return { slides: slides.map(view) };
  });

  app.post('/admin/hero-slides', { preHandler: requireManager }, async (request, reply) => {
    const parsed = slideBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    const problem = linkProblem(parsed.data);
    if (problem) return reply.code(400).send({ error: problem });

    const data = parsed.data;
    const slide = await db.heroSlide.create({
      data: {
        id: `slide_${randomUUID().replace(/-/g, '').slice(0, 10)}`,
        layout: data.layout,
        eyebrow: data.eyebrow,
        title: data.title,
        copy: data.copy,
        image: data.image?.trim() || null,
        imageAlt: data.imageAlt?.trim() || null,
        primaryLabel: data.primaryLabel,
        primaryTo: data.primaryTo,
        secondaryLabel: data.secondaryLabel?.trim() || null,
        secondaryTo: data.secondaryTo?.trim() || null,
        active: data.active ?? true,
        // New slides go last unless the caller says otherwise.
        sortOrder: data.sortOrder ?? (await db.heroSlide.count()),
      },
    });
    return reply.code(201).send({ slide: view(slide) });
  });

  app.patch('/admin/hero-slides/:id', { preHandler: requireManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = slideBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const existing = await db.heroSlide.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    const merged = {
      secondaryLabel: parsed.data.secondaryLabel !== undefined ? parsed.data.secondaryLabel : existing.secondaryLabel,
      secondaryTo: parsed.data.secondaryTo !== undefined ? parsed.data.secondaryTo : existing.secondaryTo,
    };
    const problem = linkProblem(merged);
    if (problem) return reply.code(400).send({ error: problem });

    const slide = await db.heroSlide.update({
      where: { id: existing.id },
      data: {
        ...parsed.data,
        // Normalise empty strings to NULL so "no photo" has one representation.
        ...(parsed.data.image !== undefined ? { image: parsed.data.image?.trim() || null } : {}),
        ...(parsed.data.imageAlt !== undefined ? { imageAlt: parsed.data.imageAlt?.trim() || null } : {}),
        ...(parsed.data.secondaryLabel !== undefined
          ? { secondaryLabel: parsed.data.secondaryLabel?.trim() || null }
          : {}),
        ...(parsed.data.secondaryTo !== undefined
          ? { secondaryTo: parsed.data.secondaryTo?.trim() || null }
          : {}),
      },
    });
    return { slide: view(slide) };
  });

  /**
   * Reorder in one go.
   *
   * The panel sends the whole visible order, not "move id X to N": a partial
   * move cannot express what to do with the rows it did not mention, and two
   * quick drags would otherwise interleave into an order nobody chose. The set
   * must match exactly, so a stale panel cannot silently drop a slide.
   */
  app.post('/admin/hero-slides/reorder', { preHandler: requireManager }, async (request, reply) => {
    const parsed = z.object({ ids: z.array(z.string()).min(1).max(50) }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const { ids } = parsed.data;
    const existing = await db.heroSlide.findMany({ select: { id: true } });
    const known = new Set(existing.map((slide) => slide.id));
    const unique = new Set(ids);
    if (unique.size !== ids.length || ids.some((id) => !known.has(id)) || ids.length !== known.size) {
      return reply.code(400).send({ error: 'slide_set_mismatch', hint: 'Reload the panel and try again.' });
    }

    await db.$transaction(
      ids.map((id, index) => db.heroSlide.update({ where: { id }, data: { sortOrder: index } })),
    );
    const slides = await db.heroSlide.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return { slides: slides.map(view) };
  });

  app.delete('/admin/hero-slides/:id', { preHandler: requireManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });
    const existing = await db.heroSlide.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });
    // Deleting the only slide would leave the homepage with no hero at all, so
    // the last one is switched off instead of removed.
    if ((await db.heroSlide.count()) <= 1) {
      return reply.code(409).send({ error: 'last_slide' });
    }
    await db.heroSlide.delete({ where: { id: existing.id } });
    return { ok: true };
  });
};

export default slidesRoutes;
