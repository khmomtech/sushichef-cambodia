/**
 * What sign-in methods this deployment can actually honour.
 *
 * Reported by `GET /health` and used to decide whether `/auth/request-otp` is
 * allowed to mint a code. A provider that is listed but cannot work is worse than
 * one that is hidden: the customer taps a button, waits, and blames the app.
 */
import { telegramEnabled } from '../telegram';
import { normalizePhone } from './phone';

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

/**
 * One phone number that Google Play reviewers can sign in with.
 *
 * Play requires reusable sign in details and explicitly forbids reviewers from
 * creating an account or using their own, and Telegram sign-in cannot be handed
 * over, so without this there is no way for a reviewer to get past the login
 * screen at all. Both variables must be set; either one missing disables it.
 *
 * `REVIEW_PHONE` is normalised the same way a typed number is, `REVIEW_OTP` is
 * the six digits handed back to that number only. See routes/auth.ts.
 */
export function reviewPhone() {
  const phone = normalizePhone((process.env.REVIEW_PHONE ?? '').trim());
  return /^\+855\d{8,9}$/.test(phone) && reviewOtp() !== null ? phone : null;
}

export function reviewOtp() {
  const code = (process.env.REVIEW_OTP ?? '').trim();
  return /^\d{6}$/.test(code) ? code : null;
}

export function authStatus() {
  return {
    // Phone OTP only works where a code can reach the customer. The reviewer
    // number is the one exception: the code is echoed back to that number.
    phone: devOtpEnabled() || smsEnabled() || reviewPhone() !== null,
    // True when the *only* number that can get a code is the review number. The
    // public site hides its phone form in that case — a customer typing their
    // own number would be told the channel is unavailable — while the app keeps
    // the form visible so a Play reviewer can still sign in.
    reviewOnly: !devOtpEnabled() && !smsEnabled() && reviewPhone() !== null,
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
