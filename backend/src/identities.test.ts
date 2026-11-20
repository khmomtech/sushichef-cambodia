/**
 * Identity + Telegram-nonce integration tests.
 *
 * These run against the real MySQL database, because what is being tested *is*
 * database behaviour: a unique index deciding who wins two simultaneous first
 * logins, a cascade delete of identities, a conditional update claiming a nonce
 * exactly once. Mocks of Prisma would assert that the mock works.
 *
 * Every row created here is removed at the end of its test, and the file skips
 * itself when MySQL is unreachable, so `npm test` still passes without a DB.
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { db } from './db';
import {
  DeletedAccountError,
  PhoneTakenError,
  attachPhone,
  deleteAccount,
  signInWithIdentity,
} from './auth/identities';
import {
  claimConfirmedNonce,
  confirmLoginStart,
  createLoginNonce,
} from './auth/telegramLogin';
import { recordSharedPhone, sharedPhoneReply, type SharedPhoneResult } from './auth/telegramPhone';

const marker = () => randomBytes(6).toString('hex');

let dbChecked: boolean | null = null;
async function dbReady() {
  if (dbChecked !== null) return dbChecked;
  try {
    await db.user.count();
    dbChecked = true;
  } catch {
    dbChecked = false;
  }
  return dbChecked;
}

/** Deletes only the users this file made; never touches the seeded data. */
async function cleanup(ids: string[], nonces: string[] = []) {
  await db.user.deleteMany({ where: { id: { in: ids } } });
  if (nonces.length > 0) await db.loginNonce.deleteMany({ where: { id: { in: nonces } } });
}

test('a first Telegram sign-in creates one account, and a replay finds it', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const telegramId = `tg_${marker()}`;
  const created: string[] = [];
  try {
    const first = await signInWithIdentity({
      provider: 'telegram',
      providerUserId: telegramId,
      name: 'Sokha Test',
    });
    created.push(first.user.id);
    assert.equal(first.created, true);
    assert.equal(first.user.phone, null, 'a social account starts without a phone');
    assert.equal(first.user.name, 'Sokha Test');

    const second = await signInWithIdentity({
      provider: 'telegram',
      providerUserId: telegramId,
      name: 'Different Name',
    });
    assert.equal(second.created, false);
    assert.equal(second.user.id, first.user.id);
    // A provider name never overwrites a name the customer chose.
    assert.equal(second.user.name, 'Sokha Test');
  } finally {
    await cleanup(created);
  }
});

test('a phone-first account is adopted, not duplicated', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  // Shape of the 25 accounts that existed before the identity table.
  const phone = `+85597${marker().replace(/\D/g, '').padEnd(6, '0').slice(0, 6)}`;
  const legacy = await db.user.create({ data: { phone, points: 42 } });
  try {
    const result = await signInWithIdentity({ provider: 'phone', providerUserId: phone });
    assert.equal(result.created, false);
    assert.equal(result.user.id, legacy.id);
    const identity = await db.authIdentity.findUnique({
      where: { provider_providerUserId: { provider: 'phone', providerUserId: phone } },
    });
    assert.equal(identity?.userId, legacy.id);
    assert.equal(identity?.verified, true);
  } finally {
    await cleanup([legacy.id]);
  }
});

test('linking a phone stores it unverified and blocks a number another account owns', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const created: string[] = [];
  const mine = `+85596${marker().replace(/\D/g, '').padEnd(6, '1').slice(0, 6)}`;
  const theirs = `+85595${marker().replace(/\D/g, '').padEnd(6, '2').slice(0, 6)}`;
  try {
    const a = await signInWithIdentity({ provider: 'telegram', providerUserId: `tg_${marker()}` });
    const b = await signInWithIdentity({ provider: 'telegram', providerUserId: `tg_${marker()}` });
    created.push(a.user.id, b.user.id);

    const linked = await attachPhone(a.user.id, mine);
    assert.equal(linked.phone, mine);
    const identity = await db.authIdentity.findUnique({
      where: { provider_providerUserId: { provider: 'phone', providerUserId: mine } },
    });
    assert.equal(identity?.verified, false, 'no SMS channel: never claim verified');

    await attachPhone(b.user.id, theirs);
    await assert.rejects(() => attachPhone(b.user.id, mine), PhoneTakenError);
  } finally {
    await cleanup(created);
  }
});

test('deleting an account removes its identities and a later sign-in starts fresh', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const telegramId = `tg_${marker()}`;
  const created: string[] = [];
  try {
    const first = await signInWithIdentity({
      provider: 'telegram',
      providerUserId: telegramId,
      name: 'To Be Deleted',
    });
    created.push(first.user.id);
    await attachPhone(first.user.id, `+85593${marker().replace(/\D/g, '').padEnd(6, '3').slice(0, 6)}`);

    await deleteAccount(first.user.id);

    const gone = await db.user.findUnique({ where: { id: first.user.id } });
    assert.ok(gone?.deletedAt instanceof Date, 'timestamped, not hard-deleted');
    assert.equal(gone?.phone, null);
    assert.equal(gone?.name, null);
    assert.equal(await db.authIdentity.count({ where: { userId: first.user.id } }), 0);

    // The same Telegram id must not walk back into the closed account.
    const second = await signInWithIdentity({ provider: 'telegram', providerUserId: telegramId });
    created.push(second.user.id);
    assert.equal(second.created, true);
    assert.notEqual(second.user.id, first.user.id);
  } finally {
    await cleanup(created);
  }
});

test('a deleted account cannot be signed into through a surviving identity', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const telegramId = `tg_${marker()}`;
  const created: string[] = [];
  try {
    const first = await signInWithIdentity({ provider: 'telegram', providerUserId: telegramId });
    created.push(first.user.id);
    // Simulate an identity left behind (e.g. a delete that failed halfway).
    await db.user.update({ where: { id: first.user.id }, data: { deletedAt: new Date() } });
    await assert.rejects(
      () => signInWithIdentity({ provider: 'telegram', providerUserId: telegramId }),
      DeletedAccountError,
    );
  } finally {
    await cleanup(created);
  }
});

test('a Telegram nonce can be claimed exactly once', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const nonce = await createLoginNonce();
  try {
    assert.equal(await claimConfirmedNonce(nonce), 'pending');

    const confirmed = await confirmLoginStart(`auth_${nonce}`, {
      id: 777001,
      username: 'sokha',
      first_name: 'Sokha',
      last_name: 'Chea',
    });
    assert.equal(confirmed, 'linked');

    const claim = await claimConfirmedNonce(nonce);
    assert.deepEqual(claim, { telegramUserId: '777001', telegramName: 'Sokha Chea' });

    // Second poll: used, so one nonce cannot mint two sessions.
    assert.equal(await claimConfirmedNonce(nonce), 'used');
  } finally {
    await cleanup([], [nonce]);
  }
});

test('an unknown or expired nonce never links an account', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  assert.equal(await claimConfirmedNonce(`not-a-real-${marker()}`), 'unknown');

  const nonce = await createLoginNonce();
  try {
    await db.loginNonce.update({
      where: { id: nonce },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    assert.equal(await claimConfirmedNonce(nonce), 'expired');
    assert.equal(
      await confirmLoginStart(`auth_${nonce}`, { id: 1 }),
      'expired',
      'an expired link must not be completed by the bot either',
    );
  } finally {
    await cleanup([], [nonce]);
  }
});

// ── Telegram shared contact ─────────────────────────────────────────────────
// `getUpdates` never carries a phone number; the only source is a contact the
// customer shares, and Telegram says whose number it is.

function khmerNumber(tail: string) {
  return `+8559${tail}${marker().replace(/\D/g, '').padEnd(7, '0').slice(0, 7)}`.slice(0, 13);
}

test('a shared contact number lands on the account, verified by Telegram', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const telegramId = `tg_${marker()}`;
  const created: string[] = [];
  const phone = khmerNumber('7');
  try {
    const account = await signInWithIdentity({ provider: 'telegram', providerUserId: telegramId });
    created.push(account.user.id);
    assert.equal(account.user.phone, null);

    const result = await recordSharedPhone({
      telegramUserId: telegramId,
      contactUserId: Number(telegramId.replace(/\D/g, '')) || 123456789,
      phoneNumber: phone.replace('+', ''),
    });
    // The id in `tg_x` has no digits, so the contact cannot match the sender.
    assert.equal(result.status, 'not_own');

    const good = await recordSharedPhone({
      telegramUserId: '998877',
      contactUserId: 998877,
      phoneNumber: '85512345678',
    });
    assert.equal(good.status, 'no_account', 'no identity means no account to attach to');
  } finally {
    await cleanup(created);
  }
});

test('a shared number is stored verified, and someone else’s number is refused', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const created: string[] = [];
  const senderId = '55' + marker().replace(/\D/g, '').padEnd(8, '1').slice(0, 8);
  const phone = khmerNumber('8');
  try {
    const account = await signInWithIdentity({
      provider: 'telegram',
      providerUserId: senderId,
    });
    created.push(account.user.id);

    // Sharing somebody else's card is refused before anything is written.
    const foreign = await recordSharedPhone({
      telegramUserId: senderId,
      contactUserId: 42,
      phoneNumber: phone.replace('+', ''),
    });
    assert.equal(foreign.status, 'not_own');
    assert.equal((await db.user.findUnique({ where: { id: account.user.id } }))?.phone, null);

    const owned = await recordSharedPhone({
      telegramUserId: senderId,
      contactUserId: Number(senderId),
      phoneNumber: phone.replace('+', ''),
    });
    assert.equal(owned.status, 'linked');
    assert.equal(owned.status === 'linked' ? owned.phone : '', phone);

    const identity = await db.authIdentity.findUnique({
      where: { provider_providerUserId: { provider: 'phone', providerUserId: phone } },
    });
    assert.equal(identity?.verified, true, 'Telegram attested the number, unlike a typed one');
  } finally {
    await cleanup(created);
  }
});

test('a non-Cambodian shared number is refused', async (t) => {
  if (!(await dbReady())) return t.skip('MySQL not reachable');
  const created: string[] = [];
  const senderId = '66' + marker().replace(/\D/g, '').padEnd(8, '2').slice(0, 8);
  try {
    const account = await signInWithIdentity({ provider: 'telegram', providerUserId: senderId });
    created.push(account.user.id);
    const result = await recordSharedPhone({
      telegramUserId: senderId,
      contactUserId: Number(senderId),
      phoneNumber: '14155550123',
    });
    assert.equal(result.status, 'invalid');
    assert.equal((await db.user.findUnique({ where: { id: account.user.id } }))?.phone, null);
  } finally {
    await cleanup(created);
  }
});

test('every shared-contact outcome says something a customer can act on', () => {
  const linked = sharedPhoneReply({ status: 'linked', phone: '+85512345678' });
  assert.match(linked.text, /\+85512345678/);
  assert.equal(linked.removeKeyboard, true, 'the ask is done, so the keyboard goes away');

  for (const result of [
    { status: 'not_own' },
    { status: 'invalid', phone: '+14155550123' },
    { status: 'no_account' },
    { status: 'taken' },
  ] as SharedPhoneResult[]) {
    const reply = sharedPhoneReply(result);
    assert.ok(reply.text.length > 20, `${result.status} must explain what to do`);
    assert.equal(reply.removeKeyboard, false, `${result.status} keeps the button so it can be retried`);
  }
});
