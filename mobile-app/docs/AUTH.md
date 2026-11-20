# Accounts & sign-in — implementation plan (Google · Facebook · Telegram · Apple)

Status: **Phase 0, 1 and 2 built and verified on 2026-11-09** (see §13). Google,
Facebook and Apple remain plans. Every claim about current behaviour is
code-verified (file:line); verification method is stated per item.

Scope: `backend/` (Fastify + Prisma + **MySQL**), `mobile-app/` (Flutter),
`frontend/` (React — same API, so it inherits the new endpoints).

---

## 0. Where we are today

| Item | Evidence | State |
|---|---|---|
| Sign-in UI | `lib/screens/account.dart:609` | Phone → 6-digit code. Nothing else. |
| Entry points | `account.dart:47`, `cart.dart:115` | Account tab + checkout gate. |
| Endpoints | `backend/src/routes/auth.ts` | `request-otp`, `verify`, `GET/PATCH /me`. |
| Account creation | `auth.ts:119` `db.user.upsert` | Implicit on first correct OTP. |
| Schema | `prisma/schema.prisma:27` | `phone String @unique` (NOT NULL), no identity table. |
| Packages | `mobile-app/pubspec.yaml` | No `google_sign_in` / facebook / apple / telegram; token in `SharedPreferences`. |
| OTP delivery | `auth.ts:18` `devCodeEnabled()` | **No SMS provider at all.** Production cannot create an account. |
| Signup seed | `auth.ts:121` | Every new user gets `balanceCents: 1250, points: 80`. |
| Name | `api.dart:581` `updateMe` | Exists but **no UI calls it** → Home greets `Hello, there.` |
| Deletion | — | No account-deletion path (Play Store requires one). |
| DB | `.env` | MySQL 8 on `127.0.0.1:3307`, `prisma db push`, **no versioned migrations**. |

**Conclusion:** adding social sign-in is not a UI task — it needs an identity
model, provider verification on the server, deep-link plumbing on both mobile
platforms, and a real OTP channel.

---

## 1. Decisions (locked unless you object)

1. **One `User`, many `AuthIdentity`.** Phone stops being the primary key of
   identity; it becomes one identity kind among five. Keeps orders, wallet,
   points, device tokens untouched.
2. **Phone stays required to *order*, not to *register*.** `POST /api/orders`
   already carries its own `contactName` / `phone`, so a Google-only user can
   browse and check out; we ask for the phone at first order ("link phone") so
   loyalty and order updates follow them.
3. **JWT stays exactly as-is** (`sub = userId`, 30 d). No session table, no
   refresh tokens in v1 — the current client already survives expiry by
   re-authenticating.
4. **Server-side verification only.** The client never sends a profile we trust;
   it sends a provider token/id-token and the server re-verifies it.
5. **Telegram is implemented without any Telegram SDK** (bot deep link + nonce),
   because there is no usable mobile SDK and we already run a long-polling bot.
6. **Feature flags per provider**, reported by `/health`, so a provider without
   credentials cannot break the sign-in screen.

### Confirmed by the owner (2026-11-09)

- Providers for v1: **Telegram + phone**. Google, Facebook and Apple are later
  phases, not launch requirements.
- OTP channel: **Telegram first**, no SMS contract for launch.

**Consequence, stated plainly:** Telegram cannot deliver a code to a phone number
we do not already know — bots cannot initiate a chat by number. So "Telegram OTP"
is really *Telegram sign-in* (§4) plus an **unverified phone** collected as contact
data. That already matches `POST /api/orders`, which takes its own
`contactName`/`phone` without verifying them. Verification of the phone (SMS) stays
in Phase 4 — it becomes required only if a phone number ever gains value on its own
(e.g. loyalty transfer between devices, SMS order updates).

---

## 2. Data model (MySQL-safe)

```prisma
model User {
  // ...unchanged fields, plus:
  phone      String?  @unique     // was String @unique
  identities AuthIdentity[]
  deletedAt  DateTime?            // soft delete for the Play "delete account" path
}

model AuthIdentity {
  id             String   @id @default(cuid())
  provider       String   // 'phone' | 'google' | 'facebook' | 'telegram' | 'apple'
  providerUserId String   // E.164 | google sub | fb id | telegram id | apple sub
  userId         String
  email          String?  @db.VarChar(190)
  createdAt      DateTime @default(now())
  lastLoginAt    DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerUserId])
  @@index([userId])
}

/// One row per "sign in with Telegram" attempt started from a device.
model LoginNonce {
  id        String    @id @default(cuid())   // opaque, 32-byte base64url
  provider  String    @default("telegram")
  userId    String?                          // filled when the bot replies
  consumed  Boolean   @default(false)
  expiresAt DateTime
  createdAt DateTime  @default(now())

  @@index([expiresAt])
}
```

MySQL specifics that matter here:

- `phone` NULL-able + `@unique` is safe: MySQL allows many NULLs in a unique
  index (SQLite does too, so no behaviour drift).
- `providerUserId` must be `VARCHAR(190)` — the default `VARCHAR(191)` is what
  bit us on `DeviceToken`; keep every free-text column explicitly sized.
- Charset is already `utf8mb4` (verified in the migration work) — Google/Facebook
  display names contain Khmer and emoji, so do not let a new table default.
- PK stays `cuid()` to match every other table; no autoincrement leak of user counts.

### Migration procedure (one-time, because the DB was built with `db push`)

```bash
cd backend
scripts/mysql-local.sh start                # project-local MySQL on :3307
npx prisma migrate diff \
  --from-schema-datasource prisma/schema.prisma \
  --to-schema-datamodel  prisma/schema.prisma \
  --script > /dev/null                      # sanity: empty diff before changing anything
# 1. baseline the existing database
mkdir -p prisma/migrations/0000_baseline
npx prisma migrate diff --from-empty --to-schema-datasource prisma/schema.prisma \
  --script > prisma/migrations/0000_baseline/migration.sql
npx prisma migrate resolve --applied 0000_baseline
# 2. then, after editing schema.prisma:
npx prisma migrate dev --name auth_identities
```

`prisma migrate dev` refuses if the baseline is missing, which is why the
baseline is a prerequisite phase and not an afterthought. Rollback = restore the
pre-deploy dump (`mysqldump --databases sushichef --default-character-set=utf8mb4`)
plus `migrate resolve`; SQL rollback is written by hand into the same migration
folder as `rollback.sql` because Prisma does not generate down-migrations.

---

## 3. API surface

All under `/api`. Errors keep the existing shape `{ error: '<machine_code>' }`.

| Method | Path | Body | Returns | Notes |
|---|---|---|---|---|
| POST | `/auth/request-otp` | `{phone}` | `{ok, phone, devCode?}` | unchanged |
| POST | `/auth/verify` | `{phone, code}` | `{token, user, needsProfile}` | creates account if new |
| POST | `/auth/social/google` | `{idToken}` | `{token, user, needsPhone, needsProfile}` | verify `iss`, `aud`, `exp` |
| POST | `/auth/social/facebook` | `{accessToken}` | same | `debug_token`, check `app_id` + `is_valid` |
| POST | `/auth/social/apple` | `{identityToken, nonce}` | same | Apple JWKS, `aud` = bundle id, nonce match |
| POST | `/auth/telegram/start` | — | `{nonce, deepLink, expiresIn: 300}` | 5 / 10 min per IP |
| GET | `/auth/telegram/poll` | `?nonce=` | `{status: pending\|expired\|linked, token?, user?}` | poll ≤ every 2 s |
| POST | `/auth/link-phone/request-otp` | `{phone}` (authed) | `{ok, devCode?}` | attaches phone to the session's user |
| POST | `/auth/link-phone/verify` | `{phone, code}` (authed) | `{user}` | 409 `phone_taken` if another user owns it |
| DELETE | `/me` | — (authed) | `204` | soft delete + revoke identities |

`publicUser()` gains `hasPhone: boolean` and stays backwards-compatible (web and
app read `phone`, so it becomes nullable in the type, not removed).

Health: `GET /health` → `auth: { phone: true, google: bool, facebook: bool, telegram: bool, apple: bool }`
so the app renders only buttons the server can actually honour.

---

## 4. Provider verification (server)

One module per provider, each a pure async function returning a normalised
identity — this is what makes them unit-testable without network:

```ts
// backend/src/auth/providers/google.ts
export type VerifiedIdentity = {
  provider: 'google' | 'facebook' | 'telegram' | 'apple';
  providerUserId: string;
  email?: string;
  name?: string;
};

export async function verifyGoogleIdToken(
  idToken: string,
  opts: { audiences: string[]; fetchImpl?: typeof fetch },
): Promise<VerifiedIdentity>;
```

| Provider | Verification | Rejects |
|---|---|---|
| Google | `google-auth-library` `verifyIdToken({audience})`, or manual JWKS check | wrong `aud` (web token replayed at mobile), expired, non-Google `iss` |
| Facebook | `GET graph.facebook.com/debug_token?input_token=…&access_token=<app id>\|<app secret>` → `app_id` matches, `is_valid`; then `GET /me?fields=id,name,email` | token minted for another app, expired/revoked |
| Apple | `jose` `jwtVerify` against `https://appleid.apple.com/auth/keys`, `aud` = bundle id, `nonce` hash matches | replay without matching nonce |
| Telegram | **not a token**: the bot's `getUpdates` *is* the proof. `/start auth_<nonce>` from a user → mark nonce with `message.from.id` | forged HTTP calls (no endpoint accepts a telegram id from the client) |

Env (all optional; missing ⇒ that provider is reported `false`):

```
GOOGLE_CLIENT_IDS=      # comma-separated: android,ios,web client ids
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
APPLE_BUNDLE_ID=com.sushichef.sushi_chef
TELEGRAM_LOGIN_BOT=@sushichef_ops_bot   # reuses TELEGRAM_BOT_TOKEN
SMS_PROVIDER=            # see §7
AUTH_RATE_LIMIT_PER_10MIN=10
```

**Telegram flow** (reuses the poller already running in `src/telegram.ts`):

```mermaid
sequenceDiagram
  participant App
  participant API
  participant Bot as Telegram bot poller
  participant TG as Telegram app
  App->>API: POST /auth/telegram/start
  API-->>App: {nonce, deepLink: tg://resolve?domain=bot&start=auth_<nonce>}
  App->>TG: open deep link
  TG->>Bot: /start auth_<nonce>
  Bot->>API: mark LoginNonce(nonce).userId = from.id
  App->>API: GET /auth/telegram/poll?nonce=…   (every 2 s, max 90 s)
  API-->>App: {status: linked, token, user}
```

Nonce rules: 32-byte `randomBytes` base64url, 5-minute life, single use,
`sweep` of expired rows on each `/start`, and the poll endpoint never returns a
token for a nonce that was created by a different IP unless it was created
< 60 s ago (cheap anti-enumeration; the nonce itself is 256-bit so this is
defence in depth).

---

## 5. Client (Flutter) — files and UX

### New / changed files

| File | Change |
|---|---|
| `lib/auth/auth_service.dart` *(new)* | provider calls → `POST /auth/social/*`, telegram start/poll |
| `lib/auth/secure_store.dart` *(new)* | `flutter_secure_storage` with one-time migration from `SharedPreferences` |
| `lib/screens/login.dart` *(new, extracted from `account.dart:609`)* | the real sign-in screen (§5.1) |
| `lib/screens/link_phone.dart` *(new)* | phone-link sheet used after social signup and at first order |
| `lib/state.dart` | `SessionController.signInWith(provider)`; token read/write through `secure_store` |
| `lib/screens/account.dart` | guest card gets the provider row; signed-in header shows name/phone with "Add phone" action; `Edit name` row (uses existing `updateMe`) |
| `lib/screens/cart.dart:115` | checkout gate opens `LoginScreen`; if `user.phone == null`, open `LinkPhoneSheet` instead of a bare error |
| `android/app/src/main/AndroidManifest.xml` | `<intent-filter>` for `tg:` / `https://t.me` is not needed (external launch) — but `flutter_secure_storage` needs no change; Google Sign-In needs the SHA-1 registered, not a manifest edit |
| `ios/Runner/Info.plist` | `CFBundleURLTypes` for Google reversed-client-id; `LSApplicationQueriesSchemes` = `tg` |
| `pubspec.yaml` | `google_sign_in`, `flutter_facebook_auth`, `sign_in_with_apple`, `flutter_secure_storage` |

### 5.1 Sign-in screen (single screen, no new tab)

```
┌──────────────────────────────────────────┐
│ ←                                        │
│ SUSHI CHEF                               │
│                                          │
│ WHAT'S YOUR NUMBER?                      │  displayXl, uppercase (existing type)
│ We text a one-time code. No password     │
│ to remember.                             │
│                                          │
│ PHONE NUMBER                             │  label
│ ┌──────────────────────────────────────┐ │
│ │ 012 345 678                          │ │
│ └──────────────────────────────────────┘ │
│ [        Send code        ]  ← primary   │
│                                          │
│ ────────────  or  ────────────           │
│                                          │
│ [ G  Continue with Google   ]  outline   │
│ [ f  Continue with Facebook ]  outline   │
│ [ ✈  Continue with Telegram ]  outline   │
│                                          │
│ By continuing you agree to the terms.    │ caption
└──────────────────────────────────────────┘
```

Then a second state (same route, `_sent = true`):

```
ENTER YOUR CODE
We sent a 6-digit code to +855 12 345 678.
[ 1 ][ 2 ][ 3 ][ 4 ][ 5 ][ 6 ]      ← one field, auto-submit at 6
Didn't get it? Resend in 0:24       ← countdown, disabled until 0
Use a different number
```

Rules that make it professional rather than just "works":

- **One primary action per state.** Send code / Verify / Continue.
- **Every button disables together** while a request is in flight (`_busy`) — the
  current screen already does this; keep it for the social row.
- **Provider buttons render only when `/health` reports them enabled** — no dead
  buttons in a build without credentials.
- **Social busy state**: button shows an inline 18 px spinner and keeps its label;
  the rest of the screen dims to 60 %.
- **Telegram waiting sheet**: modal bottom sheet, spinner, "Waiting for Telegram…",
  `Cancel`, 90 s timeout → "Open Telegram, then tap Continue with Telegram again."
- **Errors are sentences, mapped by code** (`phone_taken`, `invalid_code`,
  `too_many_attempts`, `provider_unavailable`, `network`) — never Dio's text
  (existing trap, `api.dart:519`).
- **Accessibility**: 48 dp minimum hit targets, `Semantics(label:)` on icon-only
  provider buttons ("Continue with Google"), contrast ≥ 4.5:1 (plum700 on white is
  7.4:1; keep gold out of text).
- **No layout shift**: provider row is reserved space, so a late `/health`
  response does not push the phone field around.

### 5.2 After-first-signin sequence

```
social login OK
  └─ user.name == null?  → NameSheet ("What should we call you?")   [skippable]
  └─ user.phone == null? → LinkPhoneSheet ("Keep your points and order updates")
                            ├─ Send code → verify → done
                            └─ Not now (remembered in prefs, asked again at checkout)
```

Because `POST /orders` already carries its own contact phone, a skipped phone
never blocks ordering — it only means no loyalty attach until linked.

---

## 6. Flutter state wiring (no new global state)

`SessionController` grows one method; everything else keeps using it:

```dart
Future<void> signInWithSocial(AuthProvider p) async {
  final result = await AuthService.instance.signIn(p); // handles SDK + /auth call
  await _storeToken(result.token);                     // secure storage
  Api.instance.token = result.token;
  _user = result.user;
  notifyListeners();
}
```

`restore()` reads secure storage first, falls back to the legacy
`SharedPreferences` key once, then deletes the legacy key. Same "only 401/403
clears the token" rule as today (`state.dart:186`) — do not regress that.

---

## 7. OTP delivery — decided: Telegram is the channel, SMS is deferred

There is currently **no** delivery channel, so production signup is impossible.
The chosen answer is to make Telegram the channel instead of buying SMS:

| Channel | Decision | Notes |
|---|---|---|
| Telegram (bot) | **v1** | Free, no contract, already the audience's default messenger. Requires the customer to have Telegram installed/signed in. |
| SMS aggregator / Twilio | deferred (Phase 4) | Needed only when a phone number must be *proven*, or for customers without Telegram. ~$0.01–0.05 per code. |
| `OTP_DEV_MODE` | dev only | Unchanged; still refused under `NODE_ENV=production`. |

What this changes in practice:

- **Primary signup = Telegram sign-in** (§4). No phone prompt on the sign-in screen
  for the Telegram path; the phone is asked once, later, as contact data.
- `POST /auth/link-phone/*` stores `phone` **unverified** (`AuthIdentity.provider =
  'phone'`, `verified: false`) unless/until an SMS channel exists. Do not label it
  "verified" in the UI, and do not let an unverified phone be used to recover an
  account.
- Keep the phone path on the sign-in screen for staff/demo/dev builds; in
  production with no SMS configured it must return `503 otp_unavailable` rather
  than minting an undeliverable code. `/health.auth.phone` reports that truth.
- Rate guards stay: 5 codes / 10 min per phone, 20 / 10 min per IP, plus a daily
  cap (`OTP_DAILY_LIMIT`) once a paid channel is added.

If "no Telegram installed" turns out to be a meaningful share of customers in the
first weeks, Phase 4 (SMS) moves ahead of Facebook/Apple — that is an evidence
decision, not a preference.

---

## 8. Professional-code checklist (applies to every phase)

- Zod schema per endpoint; no `any` in new code (`fastify.d.ts` already extends
  the request type).
- Provider modules pure + injectable `fetch` → unit tests need no network.
- No secret ever reaches the client; no provider token logged (`app.log` fields
  audited).
- Every new error code added to the Flutter `switch` **and** the web `auth.tsx`
  handler in the same PR — an unmapped code is how "Bad Request" leaks to users.
- Migrations versioned; `prisma migrate status` clean before merge.
- `flutter analyze` stays at **2 info warnings** in `lib/push.dart`; `flutter test`
  stays 12/12 plus new tests; `npm test` stays 71 pass plus new tests.
- Docs updated in the same commit (`docs/AUTH.md`, `TECHNICAL_CHECKLIST.md`).

---

## 9. Testing plan

| Layer | What | Command |
|---|---|---|
| Provider units | verify functions accept a good token, reject wrong `aud`/`app_id`/nonce, expired | `npm test` (`tsx --test src/**/*.test.ts`) |
| Routes | `app.inject` for `/auth/social/*` with a stubbed provider module, `/auth/telegram/*` happy + expired + replay, `/auth/link-phone/*` incl. `phone_taken` | same |
| Invariants | a second login with the same provider id does **not** create a second user; linking a phone that already exists returns 409 and does not merge silently | same |
| MySQL | identity rows persist, `@@unique` rejects duplicates, Khmer name round-trips (`CONVERT` check) | `scripts/auth-smoke.mjs` |
| Flutter | `LoginScreen` state machine (idle → sent → busy → error), provider row hidden when `/health` says false, `LinkPhoneSheet` validation, token written to secure store | `flutter test` |
| Device E2E | Google (real account), Telegram (real app), phone OTP (dev code), skip-phone → checkout still works, sign-out/in restores | `docs/E2E_DEVICE_PASS.md` addendum |

Nothing in this plan is "verified" until it appears in one of those rows and is
re-run in the same turn it is reported.

---

## 10. Phases, order and effort

| # | Phase | Deliverable | Effort | Blocked by |
|---|---|---|---|---|
| 0 | **Foundations** | MySQL up, `0000_baseline` migration, secure-storage token, remove demo wallet seed, name capture via `updateMe`, account-delete endpoint | 0.5 d | — |
| 1 | **Identity model + API skeleton** | `AuthIdentity` migration, `provider_user` service (`findOrCreateUser`), `/auth/social/*` with Google wired, `/auth/link-phone/*`, `/health.auth` | 1 d | Google OAuth client IDs |
| 2 | **Telegram end-to-end (launch path)** | `/auth/telegram/start|poll`, bot `/start auth_` branch, Flutter waiting sheet, unverified phone as contact data | 1 d | — (bot exists) |
| 3 | **Google end-to-end** | `google_sign_in` on Android (SHA-1) + iOS URL scheme, real device sign-in | 0.5 d | Google Cloud OAuth client |
| 4 | **SMS OTP (deferred)** | `sendOtp` channel, provider adapter, verified-phone flag, IP + daily caps, `503 otp_unavailable` | 0.5–1 d | SMS provider account |
| 5 | **Facebook (optional)** | `flutter_facebook_auth` + `debug_token` server check | 1 d + review | Facebook app review |
| 6 | **Apple (iOS only)** | `sign_in_with_apple` + JWKS verify | 0.5 d | Apple Developer Program; **required by App Store 4.8 once Google/Facebook ship on iOS** |
| 7 | **Polish + compliance** | Khmer copy pass, accessibility, account-deletion UI, docs, device E2E record | 0.5 d | — |

Total engineering for the **agreed launch scope (0 → 1 → 2 → 7)** ≈ **3 days**.
Google adds ~0.5 d; SMS ~0.5–1 d + contract lead time; Facebook/Apple are out of
scope until the store target demands them.

Confirmed order: **0 → 1 → 2 → 7**, then 3 (Google), then 4 (SMS) if evidence
shows customers without Telegram. Phases 5/6 only when the store target requires
them.

---

## 11. Risks / open questions

1. **Duplicate accounts.** Google today, phone tomorrow = two users with separate
   wallets. v1: link prompt + 409 on `phone_taken`. A merge tool is out of scope
   and needs a product decision.
2. **Telegram bot id is bot-scoped.** If we ever swap bots, `providerUserId`
   breaks — store `username` as display only, never as the key.
3. **iOS App Store 4.8** forces Apple sign-in if Google/Facebook ship on iOS.
   Building Apple support is cheap now and expensive after a rejection.
4. **`phone` becoming nullable** touches `publicUser`, `account.dart:238`,
   `cart.dart:342` — small, but the web `AccountPage.tsx` must be checked too.
5. **Wallet seed values** ($12.50 / 80 pts) are a demo artefact; removing them
   changes every existing test that asserts those numbers.
6. **No production surface is touched by this plan.** Deploying it is a separate,
   approved runbook (backup → migrate → rollback note).

---

## 12. Definition of done

- [ ] `prisma migrate status` clean; `0001_auth_identities` applied on MySQL.
- [ ] `/health.auth` reflects exactly which providers have credentials.
- [ ] **Telegram sign-in verified on the TECNO device** (real Telegram account),
      with a screenshot in `docs/screens/` and a line in `E2E_DEVICE_PASS.md`.
- [ ] Phone sign-in still works in dev; with no OTP channel in production it
      returns `503 otp_unavailable` instead of pretending.
- [ ] Linking a phone works and is stored **unverified**; a duplicate phone
      returns a readable 409 and never silently merges.
- [ ] `npm test` and `flutter test` green, counts quoted from a clean run.
- [ ] Account deletion works from Account tab (Play requirement).
- [ ] No demo wallet grant on new real accounts.

---

## 13. What was built and how it was verified (2026-11-09)

### Built

| Piece | File |
|---|---|
| Identity model (`AuthIdentity`, `LoginNonce`, nullable `User.phone`, `deletedAt`) | `backend/prisma/schema.prisma` + 2 migrations |
| Find-or-create, phone link, account deletion | `backend/src/auth/identities.ts` |
| Telegram nonce lifecycle | `backend/src/auth/telegramLogin.ts` |
| Provider availability flags | `backend/src/auth/status.ts` → `GET /health` → `auth` |
| Routes: `/auth/telegram/start`, `/auth/telegram/poll`, `PATCH /me {phone}`, `DELETE /me` | `backend/src/routes/auth.ts` |
| Bot `/start auth_<nonce>` (before the support brain) | `backend/src/telegram.ts` |
| Secure token storage + shared `adopt()` | `mobile-app/lib/state.dart` |
| Sign-in screen with provider row driven by `/health` | `mobile-app/lib/screens/login.dart` |
| Telegram polling flow (injectable clock/transport) | `mobile-app/lib/auth/telegram.dart` |
| Name / phone sheets | `mobile-app/lib/screens/profile_sheets.dart` |
| Profile rows, delete-account path, phone-less rendering | `mobile-app/lib/screens/account.dart` |
| `tg://` + `https` package visibility | `mobile-app/android/app/src/main/AndroidManifest.xml` |

### Verified — real data, no mocks

| Check | Result |
|---|---|
| `prisma migrate status` | clean; `0000_baseline`, `..._auth_identities`, `..._backfill_phone_identities` |
| Existing data survived the migration | 25 users, 25 phone identities backfilled, phone values unchanged |
| `npm test` | **78 pass** (71 existing + 7 new DB-backed identity/nonce tests) |
| `flutter test` | **17 pass** (12 existing + 5 Telegram-flow tests) |
| `flutter analyze` | 2 pre-existing `deprecated_member_use` infos only |
| `node scripts/smoke.mjs` | **47/47** on MySQL (needs `ORDERS_IGNORE_HOURS=1 OTP_DEV_MODE=1 DEMO_ADVANCE=1` outside 11:00–22:00) |
| New account contract | `points: 0`, `balanceCents: 0` (demo grant removed) |
| `POST /auth/telegram/start` | real `getMe` → `sushichef_ops_bot`, real deep link |
| **Telegram sign-in, real account** | bot recorded `telegramUserId 7543847146`; poll returned a token; user row created with `phone NULL`, name from Telegram, `AuthIdentity(telegram, verified=1)`; replay → `409 nonce_used` |
| Provider gating | with no bot token `/auth/telegram/start` → `503 provider_unavailable`, `/health.auth.telegram` false |
| OTP without a channel | `/auth/request-otp` → `503 otp_unavailable` when `OTP_DEV_MODE` is unset |
| Sign-in screen render | verified in a real Flutter build against the live API; provider row appears from `/health` |

### Not verified yet

- **On-device pass** (TECNO KL5): no device was connected during this session
  (`adb devices` empty after `kill-server`/`start-server`). The screen was verified
  in the Flutter web build instead; a device pass is still required before release.
- Opening `tg://` from the app (needs the device; the link itself was exercised by
  the human step above).
- Google / Facebook / Apple (not built).

## 14. Telegram's phone number — what is and isn't available (2026-11-10)

The Bot API's `User` object has **no phone field**. `getUpdates` can only include
`message.contact`, and Telegram sends that solely when the person taps a
`request_contact` button. Name *is* available (`first_name`/`last_name`) and is
stored at sign-up — that is why the account reads "Sothea KHET".

Implemented so the number is one tap instead of typing:

- after `/start auth_…` succeeds the bot sends a `request_contact` keyboard button;
- `src/auth/telegramPhone.ts` `recordSharedPhone()` accepts it only when
  `contact.user_id` equals the sender, normalises it, and stores the phone with
  **`verified: true`** (Telegram attested ownership, unlike a typed number);
- `sharedPhoneReply()` holds every outcome's wording (linked · not_own · invalid ·
  no_account · taken), so refusals explain themselves.

Covered by 5 tests: 4 DB-backed (linked, foreign contact, unknown id, non-KH
number) + 1 for the reply mapping. **82/82 backend tests pass.**

**Not yet exercised against the live bot** — no `LoginNonce` was created after
the code reloaded, so the button has not been tapped in a real chat.

### Web session bug found while testing this

`frontend/src/lib/auth.tsx` cleared the stored token on **any** `/me` failure, so
an API restart signed the customer out mid-checkout — the same defect the Flutter
app fixed in `state.dart` (`restore()` only clears on 401/403). Now matched.

The website also never refetched the user, so a phone attached in the bot would
never appear without a reload. It now refetches on `focus` / `visibilitychange`
(the app already refetches on resume via `shell.dart:47`).

Verified live: `PATCH /me {phone}` → header stayed "No phone number yet" until a
focus event → `+85578111222`. Reverted to `NULL` immediately after.

## 15. Account feature — product-ready pass (2026-11-10)

Reviewed every account surface against "could we ship this". What changed:

| Was | Now | Why |
|---|---|---|
| `POST /wallet/topup` credited balance with no payment, unlimited calls | Refused unless `WALLET_TOPUP_DEMO=1`; `503 wallet_topup_unavailable`; `/health.wallet.topUp` | Anyone could mint money and pay orders with it |
| "Top up ›" always shown in the app | Follows `/health`; otherwise "Top up at the counter" | A button the server refuses is a broken button |
| Payment code = 32 bars derived from the account id | Real QR of the phone number, in a bottom sheet, "YOUR ACCOUNT CODE" | The barcode was decorative and unscannable — a cashier's reader got nothing |
| `Help → support@sushichef.example` | `Help → Chat on Telegram` (opens `@sushichef_ops_bot`) | The address was invented; the bot is real |
| `Language → English` row | Removed | No localisation exists; a dead row reads as a bug |
| Web account: name/phone read-only, no deletion | "Your details" with edit (name + phone), validation messages, delete account | Parity with the app |
| `PATCH /me` `invalid_request` for every bad field | `invalid_name` / `invalid_phone` | The UI can name the field instead of saying "try again" |

Verified on the live API + MySQL:

- top-up from a signed-in session → **503 `wallet_topup_unavailable`**, and the app shows
  "Top up at the counter" instead of the link;
- web edit: name → header updates, "Saved."; phone `123` → "That is not a Cambodian mobile
  number, e.g. 012 345 678."; empty phone → saves only the name;
- app: account screen renders Name / Phone / Help → Chat on Telegram / Sign out / Delete my
  account, and the account-code sheet shows a scannable QR of `+85576870857`.

Smoke suite now needs `WALLET_TOPUP_DEMO=1` as well:
`ORDERS_IGNORE_HOURS=1 OTP_DEV_MODE=1 DEMO_ADVANCE=1 WALLET_TOPUP_DEMO=1` → **47/47**.

Still open for a real launch: a payment rail behind the wallet (top-up + counter redemption),
which is what makes the balance more than a display; and the on-device pass.

## 16. Dead controls removed (2026-11-10)

| Was | Why it had to go |
|---|---|
| Home header **QR "Scan a table code"** | Answered "Table scanning arrives with dine-in ordering". `BROWN_CLONE_SPEC.md` had already refused to copy Brown's scan FAB for exactly this reason: a stub button is a lie. |
| Home header **Notifications** bell | Always answered "No new notifications" — there is no in-app inbox, only OS pushes for order status. |
| Guest card "Demo account: 012 345 678 …" | Shipped to every customer. Now driven by `/health.auth.devCode`, which is true only while the API echoes codes (`OTP_DEV_MODE`). |
| "Use Telegram, or try later" on `otp_unavailable` | Said that even when Telegram was also off. Now conditional, and the duplicate "Sign-in is temporarily unavailable" line is suppressed while an error is showing. |

Verified with two real API instances and two builds of the same app:

- dev API (`OTP_DEV_MODE=1`) → `/health.auth.devCode: true` → guest card shows the demo hint;
- production-like API (no OTP echo, no bot token) → `{phone:false, devCode:false, telegram:false}`
  → guest card shows no hint, and "Send code" returns `503` rendered as
  **"Phone sign-in is unavailable right now. Please try again later."** — one message, no
  reference to a sign-in method the server cannot offer.
