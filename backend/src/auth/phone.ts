/**
 * Cambodian phone numbers, in one place.
 *
 * This was `routes/auth.ts`, but the Telegram bot needs it too and importing a
 * route from a service would make the two modules depend on each other.
 */

/** Cambodian numbers: 012 345 678 / 012345678 / +85512345678 / 855 12 345 678 */
export function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+')) return '+' + cleaned.slice(1).replace(/\D/g, '');
  const digits = cleaned.replace(/\D/g, '');
  if (digits.startsWith('855')) return '+' + digits;
  if (digits.startsWith('0')) return '+855' + digits.slice(1);
  return '+855' + digits;
}

export function isCambodianMobile(phone: string): boolean {
  return /^\+855\d{8,9}$/.test(phone);
}
