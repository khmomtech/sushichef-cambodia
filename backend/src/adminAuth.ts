import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db } from './db';

/**
 * Guard for the admin surface.
 *
 * There are no staff accounts in this schema — `User` is a customer — so the
 * panel authenticates with one shared secret in `ADMIN_TOKEN`, sent as the
 * `x-admin-token` header. Two decisions worth stating:
 *
 * 1. If `ADMIN_TOKEN` is unset the routes answer **503**, never 200. An admin
 *    API that is "disabled" must not quietly be an anonymous admin API.
 * 2. The comparison is timing-safe and length-checked, so a wrong token cannot
 *    be found byte by byte.
 *
 * This started as a development/staging-grade control: it did not identify
 * *who* changed a record. That is no longer good enough — a branch needs its own
 * login, and "should BKK1 staff see Toul Kok's orders?" is a question only an
 * identity can answer. So (2026-12-06) each person who uses the panel has an
 * `AdminUser` row with a role and, for STAFF, the branches they work; the panel
 * sends a 12-hour JWT and every request is resolved back to that row.
 *
 * `ADMIN_TOKEN` remains as a **break-glass OWNER** credential: it is what creates
 * the first account, and what the smoke scripts use. It is not given to staff.
 */

export type AdminRole = 'STAFF' | 'MANAGER' | 'OWNER';

const ROLE_RANK: Record<AdminRole, number> = { STAFF: 1, MANAGER: 2, OWNER: 3 };

/** Who is calling. `stores` empty means every branch (MANAGER/OWNER only). */
export type AdminPrincipal = {
  id: string;
  name: string;
  role: AdminRole;
  stores: string[];
  /** True only for the shared ADMIN_TOKEN, so the panel can label it. */
  viaToken: boolean;
};

/** Comma list, the same convention PageArt.placements uses. */
export const parseStores = (value: string | null | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

/** `scrypt$<salt>$<hash>` — no bcrypt dependency, and scrypt is in node:crypto. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function adminEnabled() {
  const token = process.env.ADMIN_TOKEN;
  return Boolean(token && token.length >= 16);
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** True when the request carries the configured admin token. */
export function tokenIsValid(headerValue: string | string[] | undefined) {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected || expected.length < 16) return false;
  const provided = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (!provided) return false;
  return safeEqual(provided, expected);
}

/**
 * Resolve the caller, or null.
 *
 * A staff token is re-checked against the database on every request: disabling
 * someone has to take effect now, not when their 12-hour token happens to
 * expire. A customer JWT is rejected because it carries no `typ`.
 */
export async function principalOf(request: any): Promise<AdminPrincipal | null> {
  const header = request.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    try {
      const payload = request.server.jwt.verify(header.slice(7)) as { sub?: string; typ?: string; pv?: number };
      if (payload.typ !== 'staff' || !payload.sub) return null;
      const user = await db.adminUser.findUnique({ where: { id: payload.sub } });
      if (!user || !user.active) return null;
      // `pv` is the password version the token was minted against. A change or
      // reset bumps `passwordChangedAt`, so every older token stops matching —
      // exact, down to the millisecond, unlike comparing `iat` (which is
      // truncated to seconds and would let a token minted in the same second
      // survive).
      const currentVersion = user.passwordChangedAt?.getTime() ?? 0;
      if ((payload.pv ?? 0) !== currentVersion) return null;
      const role = user.role as AdminRole;
      return {
        id: user.id,
        name: user.name,
        role,
        stores: parseStores(user.stores),
        viaToken: false,
      };
    } catch {
      return null;
    }
  }
  if (!adminEnabled() || !tokenIsValid(request.headers['x-admin-token'])) return null;
  return { id: 'env-token', name: 'ADMIN_TOKEN', role: 'OWNER', stores: [], viaToken: true };
}

/** The panel is "on" if there is a break-glass token or at least one account. */
export async function adminSurfaceEnabled() {
  if (adminEnabled()) return true;
  return (await db.adminUser.count({ where: { active: true } })) > 0;
}

/** Null = every branch (MANAGER/OWNER). */
/**
 * Which branches this principal may act on. Null = every branch.
 *
 * A MANAGER with branches assigned is a **branch manager**: the role decides
 * what they may do (cancel, edit the menu), the store list decides where. A
 * STAFF account always has a list — the API refuses to create one without.
 */
export const allowedStores = (principal: AdminPrincipal): string[] | null =>
  principal.stores.length ? principal.stores : null;

/** One number format, so "010 913 913" and "010913913" are the same account. */
/**
 * One shape per person: 0XXXXXXXX (nine digits, leading zero).
 *
 * This used to strip spaces only, so "010 913 913" was stored as `010913913`
 * while someone typing their own number in international form
 * ("+855 10 913 913") produced `+85510913913` — a different string, and a
 * "wrong password" for a correct password. Country code is now folded into the
 * leading zero, which also leaves every existing row (already nine digits)
 * unchanged.
 */
export const normalisePhone = (value: string) =>
  value.replace(/\D/g, '').replace(/^855/, '0');

/** Minimum role required, as a Fastify pre-handler. */
export function adminGuard(min: AdminRole = 'STAFF') {
  return async (request: any, reply: any) => {
    const principal = await principalOf(request);
    if (!principal) {
      // 503 only when nothing can authenticate at all: a wrong password and a
      // switched-off panel are different problems for whoever is at the door.
      if (!(await adminSurfaceEnabled())) {
        return reply.code(503).send({
          error: 'admin_disabled',
          hint: 'Set ADMIN_TOKEN (16+ characters) in backend/.env, or create a staff account, then restart the server.',
        });
      }
      return reply.code(401).send({ error: 'unauthorized' });
    }
    if (ROLE_RANK[principal.role] < ROLE_RANK[min]) {
      return reply.code(403).send({ error: 'forbidden', required: min, role: principal.role });
    }
    request.admin = principal;
  };
}

export const requireAdmin = adminGuard('STAFF');
export const requireManager = adminGuard('MANAGER');
export const requireOwner = adminGuard('OWNER');

const managerGuard = adminGuard('MANAGER');

/**
 * Site-wide configuration: the menu, branches, seasonal art, hero slides and
 * uploads apply to every branch, so a branch-scoped manager must not touch them.
 * Cancelling an order at their own branch stays allowed — that is `requireManager`.
 */
export async function requireGlobalManager(request: any, reply: any) {
  const rejected = await managerGuard(request, reply);
  if (rejected) return rejected;
  const principal = request.admin as AdminPrincipal;
  if (principal.stores.length > 0) {
    return reply.code(403).send({
      error: 'forbidden_global',
      hint: 'Only a manager of all branches can change the site menu.',
    });
  }
}
