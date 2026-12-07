import { randomInt } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { db } from '../db';
import type { User } from '@prisma/client';
import {
  DeletedAccountError,
  PhoneTakenError,
  attachPhone,
  deleteAccount,
  signInWithIdentity,
} from '../auth/identities';
import { claimConfirmedNonce, createLoginNonce } from '../auth/telegramLogin';
import { authStatus, devOtpEnabled, reviewOtp, reviewPhone, smsEnabled } from '../auth/status';
import { normalizePhone } from '../auth/phone';
import { botUsername, telegramEnabled } from '../telegram';

/** Wrong guesses allowed against one code before it is burned. */
const MAX_OTP_ATTEMPTS = 5;
/** Codes issued to one phone inside the throttle window. */
const OTP_ISSUE_LIMIT = 5;
const OTP_ISSUE_WINDOW_MS = 10 * 60 * 1000;
/** Telegram sign-in attempts started from one address. */
const TELEGRAM_START_LIMIT = 5;
const TELEGRAM_START_WINDOW_MS = 10 * 60 * 1000;

const telegramStarts = new Map<string, number[]>();

/** In-memory is enough: one process serves sign-in, and a restart only relaxes it. */
function allowTelegramStart(ip: string, now = Date.now()) {
  const recent = (telegramStarts.get(ip) ?? []).filter(
    (at) => now - at < TELEGRAM_START_WINDOW_MS,
  );
  if (recent.length >= TELEGRAM_START_LIMIT) {
    telegramStarts.set(ip, recent);
    return false;
  }
  recent.push(now);
  telegramStarts.set(ip, recent);
  return true;
}

/** Re-exported: callers and tests imported it from here before it moved. */
export { normalizePhone } from '../auth/phone';

export function publicUser(user: User) {
  return {
    id: user.id,
    phone: user.phone,
    // Explicit flag so clients never have to infer "no number" from a null they
    // might be reading as a parse failure.
    hasPhone: user.phone !== null,
    name: user.name,
    email: user.email,
    balanceCents: user.balanceCents,
    points: user.points,
  };
}

const authRoutes: FastifyPluginAsync = async (app) => {
  app.post('/auth/request-otp', async (request, reply) => {
    // Minting a code nothing can deliver is how the customer gets a screen that
    // says "we sent it" forever. Say so instead.
    if (!authStatus().phone) {
      return reply.code(503).send({ error: 'otp_unavailable' });
    }
    const parsed = z.object({ phone: z.string().min(6).max(24) }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_phone' });

    const phone = normalizePhone(parsed.data.phone);
    if (!/^\+855\d{8,9}$/.test(phone)) return reply.code(400).send({ error: 'invalid_phone' });

    // The reviewer number only *looks* like a working SMS channel. With no
    // provider wired, answering "ok" to anyone else leaves them waiting for a
    // message that will never arrive — say it is unavailable instead.
    const isReview = phone === reviewPhone();
    if (!isReview && !devOtpEnabled() && !smsEnabled()) {
      return reply.code(503).send({ error: 'otp_unavailable' });
    }

    // Without this, one caller can send unlimited SMS to one number.
    const recent = await db.otpCode.count({
      where: { phone, createdAt: { gte: new Date(Date.now() - OTP_ISSUE_WINDOW_MS) } },
    });
    if (recent >= OTP_ISSUE_LIMIT) {
      return reply.code(429).send({ error: 'too_many_requests', windowSeconds: 600 });
    }

    // crypto.randomInt, not Math.random: this is an authentication secret.
    // The one exception is the reviewer number: it gets a fixed, env-supplied
    // code back in the response, because Play's reviewers cannot read an SMS.
    const code = isReview ? reviewOtp()! : String(randomInt(100000, 1000000));
    await db.otpCode.updateMany({ where: { phone, consumed: false }, data: { consumed: true } });
    await db.otpCode.create({
      data: { phone, code, expiresAt: new Date(Date.now() + 5 * 60 * 1000) },
    });

    app.log.info({ phone, review: isReview }, 'otp issued');
    return {
      ok: true,
      phone,
      // Development convenience, and the reviewer number — see devOtpEnabled()
      // and reviewPhone() in auth/status.ts.
      devCode: devOtpEnabled() || isReview ? code : undefined,
    };
  });

  app.post('/auth/verify', async (request, reply) => {
    const parsed = z
      .object({ phone: z.string().min(6).max(24), code: z.string().length(6) })
      .safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const phone = normalizePhone(parsed.data.phone);

    // Look up the newest code for the phone, not the submitted one: a lookup by
    // {phone, code} silently returns "no match" forever and never counts a
    // wrong guess, which is what made the code brute-forceable.
    const otp = await db.otpCode.findFirst({
      where: { phone },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp || otp.expiresAt.getTime() < Date.now()) {
      return reply.code(401).send({ error: 'invalid_code' });
    }
    // Burned by too many wrong guesses — say so, so the app can tell the user to
    // request a new code rather than implying they mistyped it again.
    if (otp.attempts >= MAX_OTP_ATTEMPTS) {
      return reply.code(429).send({ error: 'too_many_attempts' });
    }
    // Already used, or superseded by a newer code.
    if (otp.consumed) return reply.code(401).send({ error: 'invalid_code' });

    if (otp.code !== parsed.data.code) {
      const attempts = otp.attempts + 1;
      const burned = attempts >= MAX_OTP_ATTEMPTS;
      await db.otpCode.update({
        where: { id: otp.id },
        // Burn the code on the last allowed attempt so the next request cannot
        // keep guessing against the same secret.
        data: { attempts, consumed: burned },
      });
      return reply
        .code(burned ? 429 : 401)
        .send({ error: burned ? 'too_many_attempts' : 'invalid_code' });
    }
    await db.otpCode.update({ where: { id: otp.id }, data: { consumed: true } });

    // New accounts start empty. The $12.50 / 80-point wallet that used to be
    // created here was demo scaffolding from the brand mockups — granting it to
    // every real signup would be money and loyalty points out of thin air.
    const { user, created } = await signInWithIdentity({
      provider: 'phone',
      providerUserId: phone,
      verified: true,
    });

    const token = app.jwt.sign({ sub: user.id }, { expiresIn: '30d' });
    return {
      token,
      user: publicUser(user),
      // A fresh account has no name yet, and Home greets by name.
      needsProfile: created && !user.name,
    };
  });

  /**
   * Starts a Telegram sign-in. The app opens the deep link; the bot writes the
   * sender id onto the nonce; the app polls until it is filled in.
   *
   * Nothing secret is returned and nothing secret is accepted: the bot's
   * `getUpdates` is the only writer of `telegramUserId`.
   */
  app.post('/auth/telegram/start', async (request, reply) => {
    if (!telegramEnabled()) return reply.code(503).send({ error: 'provider_unavailable' });
    if (!allowTelegramStart(request.ip)) {
      return reply.code(429).send({ error: 'too_many_requests', windowSeconds: 600 });
    }

    const username = await botUsername();
    if (!username) return reply.code(503).send({ error: 'provider_unavailable' });

    const nonce = await createLoginNonce();
    const payload = `auth_${nonce}`;
    return {
      nonce,
      expiresIn: 300,
      deepLink: `tg://resolve?domain=${username}&start=${payload}`,
      // Same target for desktop/browser users, and the fallback when the tg:
      // scheme is not handled on the device.
      webLink: `https://t.me/${username}?start=${payload}`,
    };
  });

  /** Polled by the app every ~2 s while the deep link sheet is open. */
  app.get('/auth/telegram/poll', async (request, reply) => {
    const parsed = z
      .object({ nonce: z.string().min(20).max(80) })
      .safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const claim = await claimConfirmedNonce(parsed.data.nonce);
    if (claim === 'unknown') return reply.code(404).send({ error: 'invalid_nonce' });
    if (claim === 'pending') return { status: 'pending' as const };
    if (claim === 'expired') return reply.code(410).send({ error: 'nonce_expired' });
    if (claim === 'used') return reply.code(409).send({ error: 'nonce_used' });

    try {
      const { user, created } = await signInWithIdentity({
        provider: 'telegram',
        providerUserId: claim.telegramUserId,
        name: claim.telegramName,
        verified: true,
      });
      const token = app.jwt.sign({ sub: user.id }, { expiresIn: '30d' });
      return {
        status: 'linked' as const,
        token,
        user: publicUser(user),
        needsProfile: created && !user.name,
        needsPhone: !user.phone,
      };
    } catch (error) {
      if (error instanceof DeletedAccountError) {
        return reply.code(403).send({ error: 'account_deleted' });
      }
      throw error;
    }
  });

  app.get('/me', { preHandler: app.authed }, async (request, reply) => {
    const user = await db.user.findUnique({ where: { id: request.user.sub } });
    if (!user || user.deletedAt) return reply.code(401).send({ error: 'unauthorized' });
    return { user: publicUser(user) };
  });

  /**
   * Name, email and phone.
   *
   * The phone is stored **unverified** while there is no SMS channel: it is the
   * number the kitchen calls, not a way back into the account. `verified` on the
   * identity row says which it is, and nothing offers phone-based recovery yet.
   */
  app.patch('/me', { preHandler: app.authed }, async (request, reply) => {
    const parsed = z
      .object({
        // Trimmed and non-empty: an all-spaces name is what makes Home greet
        // "Hello, there." while the account looks complete.
        name: z.string().trim().min(1).max(80).optional(),
        email: z.string().email().max(120).optional(),
        phone: z.string().min(6).max(24).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      // Name the field that failed: "invalid_request" makes every client show its
      // generic sentence, which is how a too-short phone reads as "try again".
      const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      return reply.code(400).send({
        error: fields.has('name')
          ? 'invalid_name'
          : fields.has('phone')
            ? 'invalid_phone'
            : 'invalid_request',
      });
    }

    let user: User;
    try {
      user = await db.user.update({
        where: { id: request.user.sub },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
        },
      });
      if (parsed.data.phone !== undefined) {
        const phone = normalizePhone(parsed.data.phone);
        if (!/^\+855\d{8,9}$/.test(phone)) return reply.code(400).send({ error: 'invalid_phone' });
        user = await attachPhone(user.id, phone, false);
      }
    } catch (error) {
      if (error instanceof PhoneTakenError) {
        return reply.code(409).send({ error: 'phone_taken' });
      }
      throw error;
    }

    return { user: publicUser(user) };
  });

  /**
   * Account deletion (Play Store requirement). Orders and wallet history stay for
   * accounting; the identities, push targets and profile do not.
   */
  app.delete('/me', { preHandler: app.authed }, async (request, reply) => {
    await deleteAccount(request.user.sub);
    return reply.code(204).send();
  });

  /**
   * Push registration. The app posts its FCM token after sign-in and whenever
   * the token rotates; the token is unique, so re-registering is an update
   * rather than a duplicate row.
   */
  app.post('/devices', { preHandler: app.authed }, async (request, reply) => {
    const parsed = z
      .object({
        token: z.string().min(10).max(4096),
        platform: z.enum(['android', 'ios']).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });

    const platform = parsed.data.platform ?? 'android';
    await db.deviceToken.upsert({
      where: { token: parsed.data.token },
      update: { userId: request.user.sub, platform },
      create: { userId: request.user.sub, token: parsed.data.token, platform },
    });
    return { ok: true };
  });

  /** Called on sign-out so a signed-out device stops receiving order pushes. */
  app.delete('/devices', { preHandler: app.authed }, async (request) => {
    const parsed = z.object({ token: z.string().min(10) }).safeParse(request.body);
    if (parsed.success) {
      await db.deviceToken.deleteMany({
        where: { token: parsed.data.token, userId: request.user.sub },
      });
    }
    return { ok: true };
  });
};

export default authRoutes;
