/**
 * Telegram sign-in without an SDK.
 *
 * The bot already long-polls `getUpdates`, and an update can only be produced by
 * Telegram itself — so "the customer pressed Start" *is* the proof. No token is
 * accepted from the client, which is why there is nothing here for an attacker to
 * forge; the nonce is a capability they would have to guess (256 random bits).
 *
 * Flow:
 *   app → POST /auth/telegram/start           → {nonce}
 *   app → tg://resolve?domain=<bot>&start=auth_<nonce>
 *   bot → /start auth_<nonce>                 → confirmLoginStart() writes the id
 *   app → GET /auth/telegram/poll?nonce=…     → token, once
 */
import { randomBytes } from 'node:crypto';
import { db } from '../db';

/** Telegram truncates `start` payloads at 64 chars; `auth_` + 43 fits. */
export const NONCE_PREFIX = 'auth_';
const NONCE_TTL_MS = 5 * 60 * 1000;

export type TelegramSender = {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
};

export type ConfirmResult = 'linked' | 'unknown' | 'expired' | 'used' | 'not_a_login';

export function isLoginPayload(payload: string): boolean {
  return payload.startsWith(NONCE_PREFIX);
}

export async function createLoginNonce(now = new Date()): Promise<string> {
  const id = randomBytes(32).toString('base64url');
  await db.loginNonce.create({
    data: { id, expiresAt: new Date(now.getTime() + NONCE_TTL_MS) },
  });
  // Opportunistic housekeeping: an hour past expiry is definitely dead.
  await db.loginNonce.deleteMany({
    where: { expiresAt: { lt: new Date(now.getTime() - 60 * 60 * 1000) } },
  });
  return id;
}

/** Called by the bot on `/start auth_<nonce>`. The nonce is *not* consumed yet. */
export async function confirmLoginStart(
  payload: string,
  from: TelegramSender,
  now = new Date(),
): Promise<ConfirmResult> {
  if (!isLoginPayload(payload)) return 'not_a_login';
  const nonce = payload.slice(NONCE_PREFIX.length);
  if (nonce.length < 16) return 'unknown';

  const row = await db.loginNonce.findUnique({ where: { id: nonce } });
  if (!row) return 'unknown';
  if (row.consumed) return 'used';
  if (row.expiresAt.getTime() < now.getTime()) return 'expired';

  await db.loginNonce.update({
    where: { id: nonce },
    data: {
      telegramUserId: String(from.id),
      telegramUsername: from.username ?? null,
      telegramName:
        [from.first_name, from.last_name].filter(Boolean).join(' ').trim().slice(0, 80) || null,
    },
  });
  return 'linked';
}

/**
 * Reads a confirmed nonce and burns it, so a replayed poll cannot mint a second
 * session. Returns null while still pending; `expired` when it timed out unsent.
 */
export async function claimConfirmedNonce(
  nonce: string,
  now = new Date(),
): Promise<{ telegramUserId: string; telegramName: string | null } | 'pending' | 'expired' | 'unknown' | 'used'> {
  const row = await db.loginNonce.findUnique({ where: { id: nonce } });
  if (!row) return 'unknown';
  if (row.consumed) return 'used';

  if (!row.telegramUserId) {
    return row.expiresAt.getTime() < now.getTime() ? 'expired' : 'pending';
  }

  // Conditional update: two polls in flight cannot both win.
  const claimed = await db.loginNonce.updateMany({
    where: { id: nonce, consumed: false },
    data: { consumed: true },
  });
  if (claimed.count === 0) return 'used';

  return { telegramUserId: row.telegramUserId, telegramName: row.telegramName };
}
