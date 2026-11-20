import { timingSafeEqual } from 'node:crypto';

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
 * This is a development/staging-grade control: it does not identify *who*
 * changed a record. If more than one person ever needs the panel, replace it
 * with real staff accounts rather than sharing the secret further.
 */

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

export async function requireAdmin(request: any, reply: any) {
  if (!adminEnabled()) {
    return reply.code(503).send({
      error: 'admin_disabled',
      hint: 'Set ADMIN_TOKEN (16+ characters) in backend/.env and restart the server.',
    });
  }
  if (!tokenIsValid(request.headers['x-admin-token'])) {
    return reply.code(401).send({ error: 'unauthorized' });
  }
}
