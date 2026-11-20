/**
 * What sign-in methods this deployment can actually honour.
 *
 * Reported by `GET /health` and used to decide whether `/auth/request-otp` is
 * allowed to mint a code. A provider that is listed but cannot work is worse than
 * one that is hidden: the customer taps a button, waits, and blames the app.
 */
import { telegramEnabled } from '../telegram';

/**
 * Returning the code in the HTTP response is a development convenience that
 * would be a full account takeover in production, so it needs an explicit
 * opt-in rather than relying on someone remembering to set NODE_ENV.
 */
export function devOtpEnabled() {
  return process.env.OTP_DEV_MODE === '1' && process.env.NODE_ENV !== 'production';
}

/** No SMS provider is wired yet; see docs/AUTH.md §7. */
export function smsEnabled() {
  const provider = (process.env.SMS_PROVIDER ?? 'none').trim().toLowerCase();
  return provider !== '' && provider !== 'none';
}

export function authStatus() {
  return {
    // Phone OTP only works where a code can reach the customer.
    phone: devOtpEnabled() || smsEnabled(),
    // True only while codes are echoed in the response: the app uses it to hide
    // its "demo account" hint, which must never reach a real customer.
    devCode: devOtpEnabled(),
    telegram: telegramEnabled(),
    google: Boolean(process.env.GOOGLE_CLIENT_IDS?.trim()),
    facebook: Boolean(
      process.env.FACEBOOK_APP_ID?.trim() && process.env.FACEBOOK_APP_SECRET?.trim(),
    ),
    apple: Boolean(process.env.APPLE_BUNDLE_ID?.trim()),
  };
}
