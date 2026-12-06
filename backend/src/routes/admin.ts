import type { FastifyPluginAsync } from 'fastify';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db';
import { BRANCH_CODE, dayKey } from '../orderCode';
import { chatInfo, telegramEnabled } from '../telegram';
import {
  adminSurfaceEnabled,
  allowedStores,
  hashPassword,
  parseStores,
  normalisePhone,
  principalOf,
  requireAdmin,
  requireManager,
  requireGlobalManager,
  requireOwner,
  verifyPassword,
  type AdminPrincipal,
} from '../adminAuth';
import { CANCELLABLE, flowFor } from '../flow';
import { cancelOrderInTx, TooLateToCancelError } from '../cancel';
import { notifyOrder } from '../notify';
import { audited, describeChanges, moneyText } from '../audit';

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

/** `phone → recent failed panel logins. Per process; a restart clears it. */
const loginFailures = new Map<string, { count: number; since: number }>();

/** Branch ids in, branch names out, in the same order; an unknown id stays as-is. */async function storeNamesFor(ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await db.store.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  const byId = new Map(rows.map((row) => [row.id, row.name]));
  return ids.map((id) => byId.get(id) ?? id);
}

/** A live reset link, or null. Expired, used and unknown links look the same. */
async function lookupReset(token: string | undefined) {
  if (!token) return null;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const reset = await db.adminPasswordReset.findUnique({
    where: { tokenHash },
    include: { adminUser: { select: { id: true, name: true } } },
  });
  if (!reset || reset.usedAt || reset.expiresAt.getTime() < Date.now()) return null;
  return reset;
}

/**
 * The staff half of an order's history. Written in the same transaction as the
 * status change, so a crash cannot leave a status nobody is accountable for.
 */
const eventData = (principal: AdminPrincipal, from: string, to: string) => ({
  actorId: principal.id,
  actorName: principal.name,
  actorRole: principal.role,
  fromStatus: from,
  toStatus: to,
});

const categoryBody = z.object({
  name: z.string().trim().min(1).max(60),
  // Optional on purpose: the kitchen translates at its own pace and every
  // reader falls back to `name`. Empty string clears it.
  nameKm: z.string().trim().max(120).nullable().optional(),
  slug: z.string().trim().max(40).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

/**
 * Refuses a branch group the bot cannot post into.
 *
 * A hand-typed chat id fails silently: the order is created, the announcement is
 * dropped, and nobody notices until a ticket goes missing. Both cases have a
 * different fix, so they get different errors.
 */
async function checkBranchChat(chatId: string | null | undefined) {
  const id = (chatId ?? '').trim();
  if (!id || !telegramEnabled()) return null;
  const info = await chatInfo(id);
  if (!info.exists) return 'telegram_chat_not_found' as const;
  if (!info.botIsMember) return 'telegram_bot_missing' as const;
  return null;
}

const storeBody = z.object({
  name: z.string().trim().min(1).max(60),
  // The prefix printed at the front of every order number this branch takes,
  // e.g. BKK1 in `BKK1-251206-007`. Short and stable: a customer reads it over
  // the phone. Stored upper-case; null falls back to `SC`.
  code: z
    .string()
    .trim()
    .regex(BRANCH_CODE, { message: 'Use 2–6 letters or digits, e.g. BKK1' })
    .nullable()
    .optional(),
  // The branch's Telegram staff group. Telegram ids are signed integers, and a
  // supergroup's starts with -100. Blank clears it (the branch falls back to the
  // owners' chats).
  telegramChatId: z.string().trim().max(32).regex(/^-?\d{1,20}$/, { message: 'Paste the numeric chat id the bot replies with in /whoami' }).nullable().optional(),
  // Khmer label and street address; both optional and independent.
  nameKm: z.string().trim().max(120).nullable().optional(),
  addressKm: z.string().trim().max(300).nullable().optional(),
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
  // Khmer copy, optional. A blank value means "not translated yet" and is
  // stored as NULL so readers have one thing to test.
  nameKm: z.string().trim().max(200).nullable().optional(),
  descriptionKm: z.string().trim().max(400).nullable().optional(),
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
  nameKm: string | null;
  descriptionKm: string | null;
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
  nameKm: item.nameKm,
  descriptionKm: item.descriptionKm,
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


/** Midnight in Phnom Penh, as an instant, for "today's orders". */
function startOfBusinessDay(now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Phnom_Penh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  // Phnom Penh is UTC+7 with no daylight saving, so midnight local is 07:00Z
  // minus a day's worth of month arithmetic handled by Date.
  const localMidnightUtc = Date.UTC(value('year'), value('month') - 1, value('day'), -7, 0, 0);
  return new Date(localMidnightUtc);
}

/**
 * Two branches cannot share an order prefix — `BKK1-251206-001` has to name one
 * branch. `code` is the only unique field the branch body can set, so any
 * Prisma P2002 from a store write is that collision.
 */
function isDuplicateBranchCode(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002';
}

const adminRoutes: FastifyPluginAsync = async (app) => {
  /**
   * Unauthenticated on purpose: the panel needs to distinguish "disabled" from
   * "wrong token" before it has a token to send.
   */
  app.get('/admin/session', async (request) => ({
    enabled: await adminSurfaceEnabled(),
    authenticated: Boolean(await principalOf(request)),
  }));

  /** Who is this? The panel calls it after login to learn role and branches. */
  app.get('/admin/me', { preHandler: requireAdmin }, async (request) => {
    const principal = request.admin as AdminPrincipal;
    return {
      staff: {
        id: principal.id,
        name: principal.name,
        role: principal.role,
        stores: principal.stores,
        // The bar says "BKK1", not "bkk1".
        storeNames: await storeNamesFor(principal.stores),
        viaToken: principal.viaToken,
      },
    };
  });

  /**
   * Sign in with the phone number and password an owner set.
   *
   * Wrong phone and wrong password return the same 401 — the panel must not be
   * an account-enumeration oracle. Five failures per number per 15 minutes
   * (in memory, per process) keeps a shared counter laptop from brute-forcing a
   * short password, which is the realistic threat here.
   */
  app.post('/admin/login', async (request, reply) => {
    const parsed = z
      .object({ phone: z.string().trim().min(6).max(20), password: z.string().min(1).max(120) })
      .safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    if (!(await adminSurfaceEnabled())) {
      return reply.code(503).send({ error: 'admin_disabled' });
    }

    // Stored normalised so "010 913 913" and "010913913" are one account.
    const phone = normalisePhone(parsed.data.phone);
    const { password } = parsed.data;
    const failures = loginFailures.get(phone) ?? { count: 0, since: Date.now() };
    if (failures.count >= 5 && Date.now() - failures.since < 15 * 60_000) {
      return reply.code(429).send({ error: 'too_many_attempts' });
    }

    const user = await db.adminUser.findUnique({ where: { phone } });
    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
      loginFailures.set(phone, {
        count: failures.count + 1,
        since: failures.count === 0 ? Date.now() : failures.since,
      });
      return reply.code(401).send({ error: 'invalid_credentials' });
    }
    loginFailures.delete(phone);

    await db.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const role = user.role as 'STAFF' | 'MANAGER' | 'OWNER';
    const stores = parseStores(user.stores);
    return {
      // pv = the password version this session belongs to (see principalOf).
      token: app.jwt.sign(
        { sub: user.id, typ: 'staff', pv: user.passwordChangedAt?.getTime() ?? 0 },
        { expiresIn: '12h' },
      ),
      staff: {
        id: user.id,
        name: user.name,
        role,
        stores,
        storeNames: await storeNamesFor(stores),
        viaToken: false,
      },
    };
  });

  /**
   * Change your own password. Needs the current one, so a stolen 12-hour token
   * cannot lock the real person out of their account.
   */
  app.post('/admin/me/password', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = z
      .object({ currentPassword: z.string().min(1).max(120), newPassword: z.string().min(8).max(120) })
      .safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const principal = request.admin as AdminPrincipal;
    if (principal.viaToken) return reply.code(400).send({ error: 'not_a_person' });

    const user = await db.adminUser.findUnique({ where: { id: principal.id } });
    if (!user) return reply.code(404).send({ error: 'not_found' });
    if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      return reply.code(401).send({ error: 'invalid_credentials' });
    }
    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return reply.code(400).send({ error: 'password_unchanged' });
    }

    const changedAt = new Date();
    await audited(principal, 'staff', user.id, 'update', 'Changed their own password', (tx) =>
      tx.adminUser.update({
        where: { id: user.id },
        data: { passwordHash: hashPassword(parsed.data.newPassword), passwordChangedAt: changedAt },
      }),
    );

    // Every older token is now dead; hand back one minted against the new
    // password version so the person who just did it keeps their session.
    return {
      token: app.jwt.sign(
        { sub: user.id, typ: 'staff', pv: changedAt.getTime() },
        { expiresIn: '12h' },
      ),
    };
  });

  // ---------- Staff accounts (OWNER) ----------
  const staffBody = z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(6).max(20),
    role: z.enum(['STAFF', 'MANAGER', 'OWNER']),
    stores: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    password: z.string().min(8).max(120).optional(),
    active: z.boolean().optional(),
  });

  const staffView = (u: {
    id: string;
    name: string;
    phone: string;
    role: string;
    stores: string;
    active: boolean;
    lastLoginAt: Date | null;
    createdAt: Date;
  }) => ({
    id: u.id,
    name: u.name,
    phone: u.phone,
    role: u.role,
    stores: parseStores(u.stores),
    active: u.active,
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
  });

  app.get('/admin/staff', { preHandler: requireOwner }, async () => {
    const users = await db.adminUser.findMany({ orderBy: [{ role: 'asc' }, { name: 'asc' }] });
    return { staff: users.map(staffView) };
  });

  app.post('/admin/staff', { preHandler: requireOwner }, async (request, reply) => {
    const parsed = staffBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    const { name, role, active } = parsed.data;
    const phone = normalisePhone(parsed.data.phone);
    const stores = parsed.data.stores ?? [];
    if (!parsed.data.password) return reply.code(400).send({ error: 'password_required' });

    // A branch login with no branch would see every order the moment it signed
    // in, which is the opposite of the point — so refuse the combination.
    if (role === 'STAFF' && stores.length === 0) {
      return reply.code(400).send({ error: 'stores_required', hint: 'Pick at least one branch for a staff account.' });
    }
    // An owner is defined by seeing everything; a branch list on one would be a
    // contradiction the UI cannot express.
    if (role === 'OWNER' && stores.length > 0) {
      return reply.code(400).send({ error: 'owner_all_branches' });
    }
    const known = await db.store.findMany({ where: { id: { in: stores } }, select: { id: true } });
    if (known.length !== stores.length) return reply.code(400).send({ error: 'unknown_store' });

    const exists = await db.adminUser.findUnique({ where: { phone } });
    if (exists) return reply.code(409).send({ error: 'phone_taken' });

    const staffId = `staff_${randomUUID().replace(/-/g, '').slice(0, 10)}`;

    const created = await audited(
      request.admin as AdminPrincipal,
      'staff',
      staffId,
      'create',
      `Added ${name} as ${role.toLowerCase()}${stores.length ? ` (${stores.join(', ')})` : ''}`,
      (tx) =>
        tx.adminUser.create({
          data: {
            id: staffId,
            name,
            phone,
            role,
            stores: role === 'OWNER' ? '' : stores.join(','),
            passwordHash: hashPassword(parsed.data.password!),
            active: active ?? true,
          },
        }),
    );
    return reply.code(201).send({ staff: staffView(created) });
  });

  app.patch('/admin/staff/:id', { preHandler: requireOwner }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = staffBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const existing = await db.adminUser.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    const me = request.admin as AdminPrincipal;
    // The last owner disabling or demoting themselves locks everybody out of
    // staff management, with no reset path that does not involve the server.
    if (me.id === existing.id) {
      if (parsed.data.active === false) return reply.code(400).send({ error: 'cannot_disable_self' });
      if (parsed.data.role && parsed.data.role !== 'OWNER') {
        return reply.code(400).send({ error: 'cannot_demote_self' });
      }
    }

    const role = parsed.data.role ?? (existing.role as 'STAFF' | 'MANAGER' | 'OWNER');
    const stores = parsed.data.stores ?? parseStores(existing.stores);
    if (role === 'STAFF' && stores.length === 0) {
      return reply.code(400).send({ error: 'stores_required', hint: 'Pick at least one branch for a staff account.' });
    }
    if (role === 'OWNER' && stores.length > 0) {
      return reply.code(400).send({ error: 'owner_all_branches' });
    }
    const known = await db.store.findMany({ where: { id: { in: stores } }, select: { id: true } });
    if (known.length !== stores.length) return reply.code(400).send({ error: 'unknown_store' });

    if (parsed.data.phone && parsed.data.phone !== existing.phone) {
      const clash = await db.adminUser.findUnique({ where: { phone: normalisePhone(parsed.data.phone) } });
      if (clash) return reply.code(409).send({ error: 'phone_taken' });
    }

    const changes = describeChanges(
      {
        name: existing.name,
        phone: existing.phone,
        role: existing.role,
        branches: parseStores(existing.stores).join(',') || 'all',
        active: existing.active,
      },
      {
        name: parsed.data.name ?? existing.name,
        phone: parsed.data.phone ?? existing.phone,
        role: parsed.data.role ?? existing.role,
        branches:
          parsed.data.stores !== undefined
            ? role === 'OWNER'
              ? 'all'
              : stores.join(',') || 'all'
            : parseStores(existing.stores).join(',') || 'all',
        active: parsed.data.active ?? existing.active,
      },
      { branches: 'Branches' },
    );
    // Never log the password itself — only that it was reset.
    const summary = [changes, parsed.data.password ? 'Password reset' : ''].filter(Boolean).join('; ');

    const updated = await audited(
      request.admin as AdminPrincipal,
      'staff',
      existing.id,
      'update',
      summary || 'Saved without a change',
      (tx) =>
        tx.adminUser.update({
          where: { id: existing.id },
          data: {
            ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
            ...(parsed.data.phone !== undefined ? { phone: normalisePhone(parsed.data.phone) } : {}),
            ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
            ...(parsed.data.stores !== undefined ? { stores: role === 'OWNER' ? '' : stores.join(',') } : {}),
            ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
            // An owner-set password also signs that person out everywhere; the
            // log line says so without recording the secret.
            ...(parsed.data.password
              ? { passwordHash: hashPassword(parsed.data.password), passwordChangedAt: new Date() }
              : {}),
          },
        }),
    );
    return { staff: staffView(updated) };
  });

  /**
   * Issue a one-off reset link for a person.
   *
   * No SMS provider is wired in production, and not every staff member has
   * Telegram, so a reset has to travel through a human: the owner copies the
   * link and hands it over. Only the sha256 of the token is stored, it is
   * single-use, and it dies after an hour.
   */
  app.post('/admin/staff/:id/reset-link', { preHandler: requireOwner }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    const person = await db.adminUser.findUnique({ where: { id: params.data.id } });
    if (!person) return reply.code(404).send({ error: 'not_found' });
    // A disabled account cannot sign in, so a link for it is a password reset
    // that cannot be used. Say so rather than handing over a dead link.
    if (!person.active) return reply.code(400).send({ error: 'account_disabled' });

    const principal = request.admin as AdminPrincipal;
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await audited(principal, 'staff', person.id, 'update', `Issued a password reset link for ${person.name}`, async (tx) => {
      // One live link at a time: issuing a new one retires the old.
      await tx.adminPasswordReset.updateMany({
        where: { adminUserId: person.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      return tx.adminPasswordReset.create({
        data: { adminUserId: person.id, tokenHash, expiresAt, createdBy: principal.id },
      });
    });

    // The token is returned exactly once; nothing can read it back later.
    return { token, expiresAt: expiresAt.toISOString() };
  });

  /** Public: whose password is this link for? */
  app.get('/admin/reset/:token', async (request, reply) => {
    const reset = await lookupReset((request.params as { token?: string }).token);
    if (!reset) return reply.code(404).send({ error: 'invalid_reset' });
    return { name: reset.adminUser.name };
  });

  /** Public: spend the link and set a new password. */
  app.post('/admin/reset/:token', async (request, reply) => {
    const parsed = z.object({ newPassword: z.string().min(8).max(120) }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const reset = await lookupReset((request.params as { token?: string }).token);
    if (!reset) return reply.code(404).send({ error: 'invalid_reset' });

    const now = new Date();
    try {
      await db.$transaction(async (tx) => {
        // Claim the link first: two submissions cannot both set a password.
        const claimed = await tx.adminPasswordReset.updateMany({
          where: { id: reset.id, usedAt: null },
          data: { usedAt: now },
        });
        if (claimed.count === 0) throw new Error('already_used');

        await tx.adminUser.update({
          where: { id: reset.adminUser.id },
          data: { passwordHash: hashPassword(parsed.data.newPassword), passwordChangedAt: now },
        });
        // No principal: the link holder is not signed in. Record both sides.
        await tx.auditLog.create({
          data: {
            entity: 'staff',
            entityId: reset.adminUser.id,
            action: 'update',
            summary: 'Password set through a reset link',
            actorId: reset.createdBy,
            actorName: `${reset.adminUser.name} (reset link)`,
            actorRole: 'OWNER',
          },
        });
      });
    } catch (error) {
      if ((error as Error).message === 'already_used') {
        return reply.code(409).send({ error: 'reset_used' });
      }
      throw error;
    }
    return { ok: true };
  });

  app.get('/admin/summary', { preHandler: requireAdmin }, async (request) => {
    // Order counts follow the same branch rule as the list: a branch login
    // should not learn how busy the other three are.
    const allowed = allowedStores(request.admin as AdminPrincipal);
    const inScope = allowed ? { storeId: { in: allowed } } : {};
    const [categories, items, available, stores, orders, openOrders] = await Promise.all([
      db.category.count(),
      db.menuItem.count(),
      db.menuItem.count({ where: { available: true } }),
      db.store.count(),
      db.order.count({ where: inScope }),
      db.order.count({
        where: { ...inScope, status: { in: ['CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'] } },
      }),
    ]);
    return { categories, items, available, stores, orders, openOrders };
  });

  // ---------- Audit ----------
  //
  // Manager-level: staff can move orders but cannot change the menu, so the
  // catalogue's history is not theirs to read.
  app.get('/admin/audit', { preHandler: requireManager }, async (request) => {
    const parsed = z.object({ limit: z.coerce.number().int().min(1).max(500).optional() }).safeParse(request.query);
    const limit = (parsed.success ? parsed.data.limit : 200) ?? 200;
    const entries = await db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: limit });
    return {
      entries: entries.map((entry) => ({
        id: entry.id,
        entity: entry.entity,
        entityId: entry.entityId,
        action: entry.action,
        summary: entry.summary,
        actorName: entry.actorName,
        actorRole: entry.actorRole,
        createdAt: entry.createdAt.toISOString(),
      })),
    };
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
        nameKm: c.nameKm,
        slug: c.slug,
        sortOrder: c.sortOrder,
        itemCount: c._count.items,
      })),
    };
  });

  app.post('/admin/categories', { preHandler: requireGlobalManager }, async (request, reply) => {
    const parsed = categoryBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', issues: parsed.error.issues });

    const slug = slugify(parsed.data.slug || parsed.data.name);
    const clash = await db.category.findUnique({ where: { slug } });
    if (clash) return reply.code(409).send({ error: 'slug_taken' });

    const principal = request.admin as AdminPrincipal;
    const category = await audited(principal, 'category', `cat_${slug}`, 'create', `Added category "${parsed.data.name}"`, (tx) =>
      tx.category.create({
        data: {
          id: `cat_${slug}`,
          name: parsed.data.name,
          nameKm: parsed.data.nameKm?.trim() || null,
          slug,
          sortOrder: parsed.data.sortOrder ?? 0,
        },
      }),
    );
    return reply.code(201).send({ category });
  });

  app.patch('/admin/categories/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = categoryBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const existing = await db.category.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    // Renaming is allowed; changing the slug would break /menu?category=<slug>
    // links people may have saved, so the slug only moves when explicitly sent.
    const data: { name?: string; nameKm?: string | null; slug?: string; sortOrder?: number } = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.nameKm !== undefined) data.nameKm = parsed.data.nameKm?.trim() || null;
    if (parsed.data.sortOrder !== undefined) data.sortOrder = parsed.data.sortOrder;
    if (parsed.data.slug !== undefined) {
      const slug = slugify(parsed.data.slug);
      if (slug !== existing.slug) {
        const clash = await db.category.findUnique({ where: { slug } });
        if (clash) return reply.code(409).send({ error: 'slug_taken' });
      }
      data.slug = slug;
    }

    const category = await audited(
      request.admin as AdminPrincipal,
      'category',
      existing.id,
      'update',
      describeChanges(
        { name: existing.name, slug: existing.slug, order: existing.sortOrder },
        {
          name: data.name ?? existing.name,
          slug: data.slug ?? existing.slug,
          order: data.sortOrder ?? existing.sortOrder,
        },
        { order: 'Position' },
      ) || 'Saved without a change',
      (tx) => tx.category.update({ where: { id: existing.id }, data }),
    );
    return { category };
  });

  app.delete('/admin/categories/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    const items = await db.menuItem.count({ where: { categoryId: params.data.id } });
    // Deleting the category would cascade into dishes that appear on invoices,
    // so it is refused rather than silently emptying it.
    if (items > 0) return reply.code(409).send({ error: 'category_not_empty', items });

    const existing = await db.category.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    try {
      await audited(
        request.admin as AdminPrincipal,
        'category',
        existing.id,
        'delete',
        `Deleted category "${existing.name}"`,
        (tx) => tx.category.delete({ where: { id: existing.id } }),
      );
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

  app.post('/admin/items', { preHandler: requireGlobalManager }, async (request, reply) => {
    const parsed = itemBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', issues: parsed.error.issues });

    const category = await db.category.findUnique({ where: { id: parsed.data.categoryId } });
    if (!category) return reply.code(400).send({ error: 'unknown_category' });

    const principal = request.admin as AdminPrincipal;
    // Id up front so the log row can point at the record it created.
    const id = itemId();
    const item = await audited(
      principal,
      'item',
      id,
      'create',
      `Added "${parsed.data.name}" at ${moneyText(parsed.data.priceCents)}`,
      (tx) =>
        tx.menuItem.create({
          data: {
            id,
            name: parsed.data.name,
            description: parsed.data.description,
            nameKm: parsed.data.nameKm?.trim() || null,
            descriptionKm: parsed.data.descriptionKm?.trim() || null,
            priceCents: parsed.data.priceCents,
            pieces: parsed.data.pieces ?? null,
            imageKey: parsed.data.imageKey ?? 'sushi',
            imageUrl: parsed.data.imageUrl ?? null,
            available: parsed.data.available ?? true,
            sortOrder: parsed.data.sortOrder ?? 0,
            categoryId: parsed.data.categoryId,
          },
          include: { category: true },
        }),
    );
    return reply.code(201).send({ item: toItem(item) });
  });

  app.patch('/admin/items/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = itemBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const existing = await db.menuItem.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    if (parsed.data.categoryId) {
      const category = await db.category.findUnique({ where: { id: parsed.data.categoryId } });
      if (!category) return reply.code(400).send({ error: 'unknown_category' });
    }

    // Compare what a person cares about, formatted the way they see it. A diff
    // of raw ids and cents is not an answer to "what changed?"
    const principal = request.admin as AdminPrincipal;
    const summary =
      describeChanges(
        {
          name: existing.name,
          price: moneyText(existing.priceCents),
          visible: existing.available,
          category: existing.categoryId,
          photo: existing.imageUrl,
        },
        {
          name: parsed.data.name ?? existing.name,
          price: moneyText(parsed.data.priceCents ?? existing.priceCents),
          visible: parsed.data.available ?? existing.available,
          category: parsed.data.categoryId ?? existing.categoryId,
          photo: parsed.data.imageUrl === undefined ? existing.imageUrl : parsed.data.imageUrl,
        },
        { price: 'Price', visible: 'Visible', category: 'Category', photo: 'Photo' },
      ) || 'Saved without a change';

    const item = await audited(principal, 'item', existing.id, 'update', summary, (tx) =>
      tx.menuItem.update({
        where: { id: existing.id },
        // Empty Khmer fields become NULL rather than "", so "not translated"
        // has exactly one representation in the database.
        data: {
          ...parsed.data,
          ...(parsed.data.nameKm !== undefined ? { nameKm: parsed.data.nameKm?.trim() || null } : {}),
          ...(parsed.data.descriptionKm !== undefined
            ? { descriptionKm: parsed.data.descriptionKm?.trim() || null }
            : {}),
        },
        include: { category: true },
      }),
    );
    return { item: toItem(item) };
  });

  app.delete('/admin/items/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    const used = await db.orderItem.count({ where: { menuItemId: params.data.id } });
    // Orders keep a price snapshot, but the row still points at the dish. Rather
    // than break history, hide it from the menu (`available = false`).
    if (used > 0) return reply.code(409).send({ error: 'item_in_orders', orderItems: used });

    const existing = await db.menuItem.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    const principal = request.admin as AdminPrincipal;
    try {
      await audited(principal, 'item', existing.id, 'delete', `Deleted "${existing.name}"`, (tx) =>
        tx.menuItem.delete({ where: { id: existing.id } }),
      );
    } catch {
      return reply.code(404).send({ error: 'not_found' });
    }
    return { ok: true };
  });

  // ---------- Stores ----------
  app.get('/admin/stores', { preHandler: requireAdmin }, async () => {
    const stores = await db.store.findMany({ orderBy: [{ isDefault: 'desc' }, { name: 'asc' }] });
    // A branch's group is shown by name, because "-5404553874" tells nobody
    // anything. "botIsMember: false" is the one case that matters: the branch
    // is set up, the group exists, and orders still would not arrive.
    const withChat = await Promise.all(
      stores.map(async (store) => ({
        ...store,
        telegram: store.telegramChatId ? await chatInfo(store.telegramChatId) : null,
      })),
    );
    return { stores: withChat };
  });

  app.post('/admin/stores', { preHandler: requireGlobalManager }, async (request, reply) => {
    const parsed = storeBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', issues: parsed.error.issues });

    const bad = await checkBranchChat(parsed.data.telegramChatId);
    if (bad) return reply.code(400).send({ error: bad });

    const principal = request.admin as AdminPrincipal;
    const storeId = randomUUID().replace(/-/g, '').slice(0, 10);
    const store = await audited(principal, 'store', storeId, 'create', `Added branch "${parsed.data.name}"`, async (tx) => {
      // Only one default at a time; the storefront uses it when the customer has
      // not chosen a branch yet.
      if (parsed.data.isDefault) await tx.store.updateMany({ data: { isDefault: false } });
      return tx.store.create({
        data: {
          id: storeId,
          name: parsed.data.name,
          code: parsed.data.code?.toUpperCase() ?? null,
          telegramChatId: parsed.data.telegramChatId?.trim() || null,
          nameKm: parsed.data.nameKm?.trim() || null,
          addressKm: parsed.data.addressKm?.trim() || null,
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
    }).catch((error: unknown) => {
      if (isDuplicateBranchCode(error)) return null;
      throw error;
    });
    if (!store) return reply.code(409).send({ error: 'code_taken' });
    return reply.code(201).send({ store });
  });

  app.patch('/admin/stores/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const parsed = storeBody.partial().safeParse(request.body);
    if (!params.success || !parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const existing = await db.store.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    const bad = await checkBranchChat(parsed.data.telegramChatId);
    if (bad) return reply.code(400).send({ error: bad });

    // Half a pin is worse than none: the map needs both numbers, so a patch has
    // to clear or set them together rather than inheriting the other side.
    if('lat' in parsed.data || 'lng' in parsed.data){
      const lat = 'lat' in parsed.data ? parsed.data.lat : existing.lat;
      const lng = 'lng' in parsed.data ? parsed.data.lng : existing.lng;
      if((lat === null) !== (lng === null)){
        return reply.code(400).send({ error: 'incomplete_coordinates' });
      }
    }

    const minutes = (value: number) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
    const summary =
      describeChanges(
        {
          name: existing.name,
          code: existing.code,
          telegram: existing.telegramChatId,
          address: existing.address,
          hours: existing.hours,
          open: minutes(existing.openMinutes),
          close: minutes(existing.closeMinutes),
          lastOrder: minutes(existing.lastOrderMinutes),
          pin: existing.lat !== null && existing.lng !== null ? `${existing.lat}, ${existing.lng}` : null,
          isDefault: existing.isDefault,
        },
        {
          name: parsed.data.name ?? existing.name,
          code: parsed.data.code === undefined ? existing.code : (parsed.data.code?.toUpperCase() ?? null),
          telegram:
            parsed.data.telegramChatId === undefined
              ? existing.telegramChatId
              : parsed.data.telegramChatId?.trim() || null,
          address: parsed.data.address ?? existing.address,
          hours: parsed.data.hours === undefined ? existing.hours : parsed.data.hours,
          open: minutes(parsed.data.openMinutes ?? existing.openMinutes),
          close: minutes(parsed.data.closeMinutes ?? existing.closeMinutes),
          lastOrder: minutes(parsed.data.lastOrderMinutes ?? existing.lastOrderMinutes),
          pin:
            'lat' in parsed.data || 'lng' in parsed.data
              ? parsed.data.lat !== null && parsed.data.lat !== undefined && parsed.data.lng !== null && parsed.data.lng !== undefined
                ? `${parsed.data.lat}, ${parsed.data.lng}`
                : null
              : existing.lat !== null && existing.lng !== null
                ? `${existing.lat}, ${existing.lng}`
                : null,
          isDefault: parsed.data.isDefault ?? existing.isDefault,
        },
        {
          code: 'Order code',
          telegram: 'Telegram group',
          open: 'Opens',
          close: 'Closes',
          lastOrder: 'Last order',
          pin: 'Pin',
          isDefault: 'Default',
        },
      ) || 'Saved without a change';

    const store = await audited(request.admin as AdminPrincipal, 'store', existing.id, 'update', summary, async (tx) => {
      if (parsed.data.isDefault) {
        await tx.store.updateMany({ where: { id: { not: existing.id } }, data: { isDefault: false } });
      }
      return tx.store.update({
        where: { id: existing.id },
        data: {
          ...parsed.data,
          ...(parsed.data.code !== undefined ? { code: parsed.data.code?.toUpperCase() ?? null } : {}),
          ...(parsed.data.telegramChatId !== undefined
            ? { telegramChatId: parsed.data.telegramChatId?.trim() || null }
            : {}),
          // Blank Khmer is NULL, matching the rest of the panel.
          ...(parsed.data.nameKm !== undefined ? { nameKm: parsed.data.nameKm?.trim() || null } : {}),
          ...(parsed.data.addressKm !== undefined ? { addressKm: parsed.data.addressKm?.trim() || null } : {}),
        },
      });
    }).catch((error: unknown) => {
      if (isDuplicateBranchCode(error)) return null;
      throw error;
    });
    if (!store) return reply.code(409).send({ error: 'code_taken' });
    return { store };
  });

  app.delete('/admin/stores/:id', { preHandler: requireGlobalManager }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    const orders = await db.order.count({ where: { storeId: params.data.id } });
    if (orders > 0) return reply.code(409).send({ error: 'store_has_orders', orders });

    const existing = await db.store.findUnique({ where: { id: params.data.id } });
    if (!existing) return reply.code(404).send({ error: 'not_found' });

    try {
      await audited(
        request.admin as AdminPrincipal,
        'store',
        existing.id,
        'delete',
        `Deleted branch "${existing.name}"`,
        (tx) => tx.store.delete({ where: { id: existing.id } }),
      );
    } catch {
      return reply.code(404).send({ error: 'not_found' });
    }
    return { ok: true };
  });

  // ---------- Orders ----------
  //
  // Branch scoping lives on the server, not just in the picker: staff at one
  // branch must be able to work "all orders for BKK1" without paging through the
  // other three, and the same filter is what a per-branch role will be clamped to
  // later (see the role question in adminAuth.ts).
  app.get('/admin/orders', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = z
      .object({
        status: z.string().max(20).optional(),
        storeId: z.string().max(40).optional(),
        limit: z.coerce.number().int().min(1).max(200).optional(),
        // Paging for the panel. The list is newest-first, so the offset is a
        // position in that order, not a page number that has to be converted.
        offset: z.coerce.number().int().min(0).max(1_000_000).optional(),
      })
      .safeParse(request.query);
    const filters = parsed.success ? parsed.data : {};

    // Branch staff are clamped server-side. Asking for another branch is a 403
    // rather than an empty list: an empty list reads as "no orders", which is a
    // different and misleading answer.
    const allowed = allowedStores(request.admin as AdminPrincipal);
    if (allowed && filters.storeId && !allowed.includes(filters.storeId)) {
      return reply.code(403).send({ error: 'forbidden_store', stores: allowed });
    }

    // Today's figures, scoped the same way. The kitchen asks this every
    // morning — how many orders, how much money, anything cancelled — and until
    // now the panel could not answer it without adding up a list by hand.
    const dayStart = startOfBusinessDay();
    const inScope = allowed ? { storeId: { in: filters.storeId ? [filters.storeId] : allowed } } : filters.storeId ? { storeId: filters.storeId } : {};
    const todayRows = await db.order.findMany({
      where: { ...inScope, createdAt: { gte: dayStart } },
      select: { status: true, totalCents: true },
    });
    const todayCount = todayRows.length;
    const todayCancelled = todayRows.filter((row) => row.status === 'CANCELLED').length;
    const todayRevenueCents = todayRows
      .filter((row) => row.status !== 'CANCELLED')
      .reduce((sum, row) => sum + row.totalCents, 0);
    const today = {
      day: dayKey(dayStart),
      orders: todayCount,
      cancelled: todayCancelled,
      revenueCents: todayRevenueCents,
    };

    const where = {
      ...(filters.status ? { status: filters.status } : {}),
      ...inScope,
    };
    const [orders, total] = await Promise.all([db.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: filters.offset ?? 0,
      take: filters.limit ?? 50,
      include: {
        items: true,
        store: { select: { id: true, name: true } },
        // Last few staff actions, so the panel can answer "who moved this?"
        // without a second request per row.
        events: { orderBy: { createdAt: 'desc' }, take: 4 },
      },
    }), db.order.count({ where })]);

    // Open orders per branch, independent of the status filter: the picker is a
    // "where is the work" control, so a branch with three orders in the kitchen
    // still shows 3 when the list is filtered to CANCELLED.
    const openByStore = await db.order.groupBy({
      by: ['storeId'],
      where: {
        status: { in: ['CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'] },
        ...(allowed ? { storeId: { in: allowed } } : {}),
      },
      _count: { _all: true },
    });

    return {
      openByStore: Object.fromEntries(openByStore.map((row) => [row.storeId, row._count._all])),
      total,
      today,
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
        history: o.events.map((event) => ({
          from: event.fromStatus,
          to: event.toStatus,
          actorName: event.actorName,
          actorRole: event.actorRole,
          createdAt: event.createdAt.toISOString(),
        })),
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

    const principal = request.admin as AdminPrincipal;
    const allowed = allowedStores(principal);
    if (allowed && !allowed.includes(order.storeId)) {
      return reply.code(403).send({ error: 'forbidden_store' });
    }
    // Cancelling is the transition that refunds wallet money and puts points
    // back; a branch login cannot do it. Moving an order through the kitchen
    // is exactly what staff are for.
    if (parsed.data.status === 'CANCELLED' && principal.role === 'STAFF') {
      return reply.code(403).send({ error: 'forbidden', required: 'MANAGER', role: principal.role });
    }

    const wanted = parsed.data.status;
    const flow = flowFor(order.mode) as readonly string[];
    if (wanted === 'CANCELLED') {
      if (!CANCELLABLE.includes(order.status)) return reply.code(400).send({ error: 'too_late_to_cancel' });
      // A cancel is the one transition that moves money and points, so it goes
      // through the same guarded path as the customer route (see cancel.ts).
      // The panel used to write the status on its own, which left wallet-paid
      // orders unrefunded and their points in place.
      const cancelled = await db
        .$transaction(async (tx) => {
          const result = await cancelOrderInTx(tx, order);
          await tx.orderEvent.create({
            data: { orderId: order.id, ...eventData(principal, order.status, 'CANCELLED') },
          });
          return result;
        })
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

    const updated = await db.$transaction(async (tx) => {
      const row = await tx.order.update({ where: { id: order.id }, data: { status: wanted } });
      await tx.orderEvent.create({
        data: { orderId: row.id, ...eventData(principal, order.status, wanted) },
      });
      return row;
    });
    // Same fan-out as a staff button press: open app (SSE) and closed app (FCM).
    notifyOrder(order.userId, {
      id: updated.id,
      code: updated.code,
      status: updated.status,
      mode: updated.mode,
    });
    return { order: { id: updated.id, code: updated.code, status: updated.status, mode: updated.mode } };
  });

  // ---------- Customers ----------
  //
  // Read-only on purpose. Points and wallet balance are money-adjacent, and the
  // panel has no reason field to attach to a manual adjustment — an unexplained
  // "+500 points" is indistinguishable from a bug later. Staff can find and
  // inspect an account; money still only moves through order/reward flows.
  app.get('/admin/customers', { preHandler: requireAdmin }, async (request) => {
    const parsed = z
      .object({
        q: z.string().trim().max(80).optional(),
        limit: z.coerce.number().int().min(1).max(200).optional(),
      })
      .safeParse(request.query);
    const q = parsed.success ? parsed.data.q?.trim() : undefined;
    const limit = (parsed.success ? parsed.data.limit : 50) ?? 50;

    // One search box, because whoever is at the counter has one of: a phone
    // number, a name, an email, or the Telegram id from a support message.
    // Branch staff see the customers they have actually served — the ones with
    // an order at their branch. Anyone else is somebody else's customer.
    const allowed = allowedStores(request.admin as AdminPrincipal);
    const users = await db.user.findMany({
      where: {
        ...(q
          ? {
              OR: [
                { phone: { contains: q } },
                { name: { contains: q } },
                { email: { contains: q } },
                { identities: { some: { providerUserId: { contains: q } } } },
              ],
            }
          : {}),
        ...(allowed ? { orders: { some: { storeId: { in: allowed } } } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        identities: { select: { provider: true, verified: true, lastLoginAt: true } },
        _count: { select: { orders: true, deviceTokens: true } },
      },
    });

    // Spend and "last order" cannot come off User: they live on Order, and a
    // cancelled order is not revenue however often the customer hit send.
    const ids = users.map((u) => u.id);
    const totals = ids.length
      ? await db.order.groupBy({
          by: ['userId'],
          where: {
            userId: { in: ids },
            status: { not: 'CANCELLED' },
            ...(allowed ? { storeId: { in: allowed } } : {}),
          },
          _sum: { totalCents: true },
          _max: { createdAt: true },
          _count: { _all: true },
        })
      : [];
    const byUser = new Map(totals.map((t) => [t.userId, t]));

    return {
      customers: users.map((u) => {
        const t = byUser.get(u.id);
        const lastLoginAt = u.identities.reduce<Date | null>(
          (latest, i) => (!latest || i.lastLoginAt > latest ? i.lastLoginAt : latest),
          null,
        );
        return {
          id: u.id,
          name: u.name,
          phone: u.phone,
          email: u.email,
          points: u.points,
          balanceCents: u.balanceCents,
          createdAt: u.createdAt.toISOString(),
          // Set by the store's "delete my account": the row stays so order
          // history still reconciles, but the person is gone.
          deletedAt: u.deletedAt?.toISOString() ?? null,
          channels: [...new Set(u.identities.map((i) => i.provider))],
          verifiedChannels: [...new Set(u.identities.filter((i) => i.verified).map((i) => i.provider))],
          devices: u._count.deviceTokens,
          orders: t?._count._all ?? 0,
          spendCents: t?._sum.totalCents ?? 0,
          lastOrderAt: t?._max.createdAt?.toISOString() ?? null,
          lastLoginAt: lastLoginAt?.toISOString() ?? null,
        };
      }),
    };
  });

  app.get('/admin/customers/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_request' });

    const user = await db.user.findUnique({
      where: { id: params.data.id },
      include: {
        identities: { select: { provider: true, verified: true, lastLoginAt: true } },
        deviceTokens: { select: { platform: true, updatedAt: true } },
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            code: true,
            status: true,
            mode: true,
            totalCents: true,
            createdAt: true,
            store: { select: { name: true } },
          },
        },
        walletTxns: { orderBy: { createdAt: 'desc' }, take: 10 },
        redemptions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { reward: { select: { title: true, pointsCost: true } } },
        },
      },
    });
    if (!user) return reply.code(404).send({ error: 'not_found' });

    // 404, not 403: whether this account exists at another branch is itself
    // information a branch login should not be able to probe for.
    const allowed = allowedStores(request.admin as AdminPrincipal);
    if (allowed) {
      const served = await db.order.count({
        where: { userId: user.id, storeId: { in: allowed } },
      });
      if (!served) return reply.code(404).send({ error: 'not_found' });
    }

    const lifetime = await db.order.aggregate({
      where: { userId: user.id, status: { not: 'CANCELLED' } },
      _sum: { totalCents: true },
      _count: { _all: true },
    });

    return {
      customer: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        points: user.points,
        balanceCents: user.balanceCents,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
        deletedAt: user.deletedAt?.toISOString() ?? null,
        spendCents: lifetime._sum.totalCents ?? 0,
        paidOrders: lifetime._count._all,
        identities: user.identities.map((i) => ({
          provider: i.provider,
          verified: i.verified,
          lastLoginAt: i.lastLoginAt.toISOString(),
        })),
        devices: user.deviceTokens.map((d) => ({
          platform: d.platform,
          updatedAt: d.updatedAt.toISOString(),
        })),
      },
      orders: user.orders.map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        mode: o.mode,
        totalCents: o.totalCents,
        createdAt: o.createdAt.toISOString(),
        store: o.store.name,
      })),
      wallet: user.walletTxns.map((t) => ({
        id: t.id,
        kind: t.kind,
        amountCents: t.amountCents,
        note: t.note,
        createdAt: t.createdAt.toISOString(),
      })),
      redemptions: user.redemptions.map((r) => ({
        id: r.id,
        code: r.code,
        title: r.reward.title,
        pointsCost: r.reward.pointsCost,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  });
};

export default adminRoutes;
