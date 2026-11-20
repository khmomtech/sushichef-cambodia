/**
 * The phone number Telegram can give us — but only when the customer taps
 * "Share my phone number".
 *
 * `getUpdates` never contains a phone number: the Bot API's `User` object has no
 * such field. What it can contain is `message.contact`, and Telegram only sends
 * that after the person presses a `request_contact` button. Telegram also
 * attests who the contact belongs to, which is why this path stores the number
 * as **verified** while a typed-in number stays unverified.
 *
 * Kept separate from `telegram.ts` because that module owns network I/O; this one
 * is only database rules, so it can be tested without a bot.
 */
import { attachPhone, PhoneTakenError } from './identities';
import { db } from '../db';
import { isCambodianMobile, normalizePhone } from './phone';

export type SharedPhoneResult =
  | { status: 'linked'; phone: string }
  | { status: 'not_own' }
  | { status: 'invalid'; phone: string }
  | { status: 'no_account' }
  | { status: 'taken' };

/** What the bot replies after a shared contact. Pure, so it can be asserted. */
export function sharedPhoneReply(result: SharedPhoneResult): { text: string; removeKeyboard: boolean } {
  switch (result.status) {
    case 'linked':
      return {
        text: `✅ ${result.phone} is on your Sushi Chef account. Open the app and it will be there.`,
        removeKeyboard: true,
      };
    case 'not_own':
      return {
        text: 'That is someone else’s number. Share your own from Telegram, please.',
        removeKeyboard: false,
      };
    case 'invalid':
      return {
        text: 'I can only store Cambodian mobile numbers. Add one in the app instead.',
        removeKeyboard: false,
      };
    case 'no_account':
      return {
        text: 'Tap “Continue with Telegram” in the app first, then share your number here.',
        removeKeyboard: false,
      };
    case 'taken':
      return {
        text: 'That number is already on another Sushi Chef account.',
        removeKeyboard: false,
      };
  }
}

export async function recordSharedPhone(input: {
  /** The Telegram user who sent the message (`message.from.id`). */
  telegramUserId: string;
  /** `message.contact.user_id` — set when the contact is a Telegram account. */
  contactUserId?: number | string | null;
  /** `message.contact.phone_number`, e.g. "85512345678". */
  phoneNumber: string;
}): Promise<SharedPhoneResult> {
  // A shared *other* person's contact has no `user_id` matching the sender, and
  // attaching it would put someone else's number on this account.
  if (input.contactUserId == null || String(input.contactUserId) !== input.telegramUserId) {
    return { status: 'not_own' };
  }

  const phone = normalizePhone(input.phoneNumber);
  if (!isCambodianMobile(phone)) return { status: 'invalid', phone };

  const identity = await db.authIdentity.findUnique({
    where: {
      provider_providerUserId: { provider: 'telegram', providerUserId: input.telegramUserId },
    },
  });
  if (!identity) return { status: 'no_account' };

  try {
    // verified: Telegram attested that this number belongs to this account.
    await attachPhone(identity.userId, phone, true);
    return { status: 'linked', phone };
  } catch (error) {
    if (error instanceof PhoneTakenError) return { status: 'taken' };
    throw error;
  }
}
