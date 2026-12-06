import type { FastifyPluginAsync } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db';
import { requireGlobalManager } from '../adminAuth';
import type { AdminPrincipal } from '../adminAuth';
import { audited, describeChanges } from '../audit';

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
  // Khmer copy, optional and independent per field: translating the headline
  // before the body is a normal half-step, and each falls back on its own.
  eyebrowKm: z.string().trim().max(160).nullish(),
  titleKm: z.string().trim().max(300).nullish(),
  copyKm: z.string().trim().max(800).nullish(),
  primaryLabelKm: z.string().trim().max(60).nullish(),
  secondaryLabelKm: z.string().trim().max(60).nullish(),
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
  eyebrowKm: slide.eyebrowKm,
  titleKm: slide.titleKm,
  copyKm: slide.copyKm,
  primaryLabelKm: slide.primaryLabelKm,
  secondaryLabelKm: slide.secondaryLabelKm,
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

  app.get('/admin/hero-slides', { preHandler: requireGlobalManager }, async () => {
    const slides = await db.heroSlide.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return { slides: slides.map(view) };
  });

  app.post('/admin/hero-slides', { preHandler: requireGlobalManager }, async (request, reply) => {
    const parsed = slideBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    const problem = linkProblem(parsed.data);
    if (problem) return reply.code(400).send({ error: problem });

    const data = parsed.data;
    const slideId = `slide_${randomUUID().replace(/-/g, '').slice(0, 10)}`;
    const slide = await audited(
      request.admin as AdminPrincipal,
      'slide',
      slideId,
      'create',
      `Added slide "${data.eyebrow}"`,
      async (tx) =>
        tx.heroSlide.create({
          data: {
            id: slideId,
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
            eyebrowKm: data.eyebrowKm?.trim() || null,
            titleKm: data.titleKm?.trim() || null,
            copyKm: data.copyKm?.trim() || null,
            primaryLabelKm: data.primaryLabelKm?.trim() || null,
            secondaryLabelKm: data.secondaryLabelKm?.trim() || null,
            active: data.active ?? true,
            // New slides go last unless the caller says otherwise.
            sortOrder: data.sortOrder ?? (await tx.heroSlide.count()),
          },
        }),
    );
    return reply.code(201).send({ slide: view(slide) });
  });

  app.patch('/admin/hero-slides/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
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

    const summary =
      describeChanges(
        {
          layout: existing.layout,
          eyebrow: existing.eyebrow,
          headline: existing.title.replace(/\n/g, ' / '),
          photo: existing.image,
          active: existing.active,
          order: existing.sortOrder,
        },
        {
          layout: parsed.data.layout ?? existing.layout,
          eyebrow: parsed.data.eyebrow ?? existing.eyebrow,
          headline: (parsed.data.title ?? existing.title).replace(/\n/g, ' / '),
          photo: parsed.data.image === undefined ? existing.image : parsed.data.image,
          active: parsed.data.active ?? existing.active,
          order: parsed.data.sortOrder ?? existing.sortOrder,
        },
        { headline: 'Headline', photo: 'Photo', active: 'Showing', order: 'Position' },
      ) || 'Saved without a change';

    const slide = await audited(request.admin as AdminPrincipal, 'slide', existing.id, 'update', summary, (tx) =>
      tx.heroSlide.update({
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
          // Same rule as the English fields: blank Khmer is NULL, not "".
          ...(parsed.data.eyebrowKm !== undefined ? { eyebrowKm: parsed.data.eyebrowKm?.trim() || null } : {}),
          ...(parsed.data.titleKm !== undefined ? { titleKm: parsed.data.titleKm?.trim() || null } : {}),
          ...(parsed.data.copyKm !== undefined ? { copyKm: parsed.data.copyKm?.trim() || null } : {}),
          ...(parsed.data.primaryLabelKm !== undefined
            ? { primaryLabelKm: parsed.data.primaryLabelKm?.trim() || null }
            : {}),
          ...(parsed.data.secondaryLabelKm !== undefined
            ? { secondaryLabelKm: parsed.data.secondaryLabelKm?.trim() || null }
            : {}),
        },
      }),
    );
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
  app.post('/admin/hero-slides/reorder', { preHandler: requireGlobalManager }, async (request, reply) => {
    const parsed = z.object({ ids: z.array(z.string()).min(1).max(50) }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const { ids } = parsed.data;
    const existing = await db.heroSlide.findMany({ select: { id: true, eyebrow: true } });
    const known = new Set(existing.map((slide) => slide.id));
    const unique = new Set(ids);
    if (unique.size !== ids.length || ids.some((id) => !known.has(id)) || ids.length !== known.size) {
      return reply.code(400).send({ error: 'slide_set_mismatch', hint: 'Reload the panel and try again.' });
    }

    // The log line names the slides in their new order; a list of ids would not
    // tell anyone what the carousel looks like now.
    const order = ids
      .map((id) => existing.find((slide) => slide.id === id)?.eyebrow ?? id)
      .map((name) => `"${name}"`)
      .join(' → ');

    const slides = await audited(
      request.admin as AdminPrincipal,
      'slide',
      'carousel',
      'reorder',
      `Order: ${order}`,
      async (tx) => {
        for (const [index, id] of ids.entries()) {
          await tx.heroSlide.update({ where: { id }, data: { sortOrder: index } });
        }
        return tx.heroSlide.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
      },
    );
    return { slides: slides.map(view) };
  });

  app.delete('/admin/hero-slides/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });
    const existing = await db.heroSlide.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });
    // Deleting the only slide would leave the homepage with no hero at all, so
    // the last one is switched off instead of removed.
    if ((await db.heroSlide.count()) <= 1) {
      return reply.code(409).send({ error: 'last_slide' });
    }
    await audited(
      request.admin as AdminPrincipal,
      'slide',
      existing.id,
      'delete',
      `Deleted slide "${existing.eyebrow}"`,
      (tx) => tx.heroSlide.delete({ where: { id: existing.id } }),
    );
    return { ok: true };
  });
};

export default slidesRoutes;
