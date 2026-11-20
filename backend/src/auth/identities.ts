/**
 * Identities: who a customer is, and how they proved it.
 *
 * A `User` can be reached through several providers (Telegram + phone today,
 * Google/Facebook/Apple later). Every sign-in funnels through this module so
 * "find the account, or make one" exists exactly once — the previous `upsert` by
 * phone, copied into each new route, is how two accounts for one person happen.
 *
 * Not modelled here: merging two existing accounts. Deciding that a phone and a
 * Telegram id are the same human needs a person, so the API asks instead.
 */
import type { User } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { db } from '../db';

export type Provider = 'phone' | 'google' | 'facebook' | 'telegram' | 'apple';

export type IdentityInput = {
  provider: Provider;
  /** E.164 for `phone`, `sub` for Google/Apple, the numeric id for the rest. */
  providerUserId: string;
  name?: string | null;
  email?: string | null;
  /** False only for a phone number we act on but have never proven. */
  verified?: boolean;
};

/** The account was deleted by its owner; signing in must not resurrect it. */
export class DeletedAccountError extends Error {
  constructor() {
    super('account_deleted');
    this.name = 'DeletedAccountError';
  }
}

/** Another account already owns this phone number. */
export class PhoneTakenError extends Error {
  constructor() {
    super('phone_taken');
    this.name = 'PhoneTakenError';
  }
}

function clean(value: string | null | undefined, max: number) {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

/**
 * Applies details the provider knows to fields we have not filled in yet.
 * Never overwrites: a customer who typed their own name keeps it.
 */
async function fillProfile(user: User, input: IdentityInput): Promise<User> {
  const name = clean(input.name, 80);
  const email = clean(input.email, 120);
  const patch: Prisma.UserUpdateInput = {};
  if (!user.name && name) patch.name = name;
  if (!user.email && email) patch.email = email;
  if (Object.keys(patch).length === 0) return user;
  return db.user.update({ where: { id: user.id }, data: patch });
}

/**
 * Finds the account behind an identity, creating it on first sight.
 *
 * `phone` is special: accounts made before this table existed have a phone and
 * no identity row, so the user is looked up by number first and adopted rather
 * than duplicated.
 */
export async function signInWithIdentity(
  input: IdentityInput,
): Promise<{ user: User; created: boolean }> {
  const verified = input.verified ?? true;
  const where = {
    provider_providerUserId: {
      provider: input.provider,
      providerUserId: input.providerUserId,
    },
  };

  const attach = async (user: User, created: boolean) => {
    const name = clean(input.name, 80);
    const email = clean(input.email, 120);
    await db.authIdentity.upsert({
      where,
      create: {
        provider: input.provider,
        providerUserId: input.providerUserId,
        userId: user.id,
        email,
        verified,
      },
      update: { lastLoginAt: new Date(), ...(verified ? { verified: true } : {}) },
    });
    return { user, created };
  };

  const existing = await db.authIdentity.findUnique({ where, include: { user: true } });
  if (existing) {
    if (existing.user.deletedAt) throw new DeletedAccountError();
    await db.authIdentity.update({
      where: { id: existing.id },
      data: { lastLoginAt: new Date(), ...(verified ? { verified: true } : {}) },
    });
    return { user: await fillProfile(existing.user, input), created: false };
  }

  if (input.provider === 'phone') {
    const byPhone = await db.user.findFirst({
      where: { phone: input.providerUserId, deletedAt: null },
    });
    if (byPhone) return attach(byPhone, false);
  }

  try {
    return await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          // A social account has no phone until it links one; that column is
          // nullable precisely for this case.
          phone: input.provider === 'phone' ? input.providerUserId : null,
          name: clean(input.name, 80),
          email: clean(input.email, 120),
        },
      });
      await tx.authIdentity.create({
        data: {
          provider: input.provider,
          providerUserId: input.providerUserId,
          userId: user.id,
          email: clean(input.email, 120),
          verified,
        },
      });
      return { user, created: true };
    });
  } catch (error) {
    // Two simultaneous first logins: the unique index on (provider, id) decides
    // the winner, and the loser simply signs into the account that now exists.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const winner = await db.authIdentity.findUnique({ where, include: { user: true } });
      if (winner) return { user: winner.user, created: false };
    }
    throw error;
  }
}

/**
 * Attaches a phone number to a signed-in account.
 *
 * `verified` stays false at launch because there is no SMS channel: the number is
 * contact data for the kitchen, not proof of identity, so it must never be used
 * to recover or log into an account.
 */
export async function attachPhone(
  userId: string,
  phone: string,
  verified = false,
): Promise<User> {
  const owner = await db.user.findUnique({ where: { phone } });
  if (owner && owner.id !== userId) throw new PhoneTakenError();

  return db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id: userId }, data: { phone } });
    await tx.authIdentity.upsert({
      where: { provider_providerUserId: { provider: 'phone', providerUserId: phone } },
      create: { provider: 'phone', providerUserId: phone, userId, verified },
      update: { verified, lastLoginAt: new Date() },
    });
    return user;
  });
}

/**
 * Play Store requires an in-app way to delete an account. Orders and wallet
 * history stay (accounting), the person does not: identities, push targets and
 * profile are removed so the same Telegram/phone creates a clean account next
 * time instead of signing back into this one.
 */
export async function deleteAccount(userId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.deviceToken.deleteMany({ where: { userId } });
    await tx.authIdentity.deleteMany({ where: { userId } });
    await tx.user.update({
      where: { id: userId },
      data: {
        deletedAt: new Date(),
        phone: null,
        name: null,
        email: null,
        balanceCents: 0,
        points: 0,
      },
    });
  });
}
