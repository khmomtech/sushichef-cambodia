# End-to-end pass on the TECNO KL5 — 2026-11-09

Ran the whole customer journey on the real device (720×1600 px = 360×800 dp)
against the local API through `adb reverse`. Screenshots: `docs/screens/`
(`01-menu` … `08-cancelled`), raw set in `/tmp/e2e/`.

## What was exercised

| # | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | Home loads, store resolved from the API | pass — "Phnom Penh · BKK1" | `01-menu.png` (same header) |
| 2 | Menu: 129 dishes, search field, category chips | pass, one layout defect | `01-menu.png` |
| 3 | Add a dish from the row's `+` | pass — "1 in cart", snackbar, cart bar $11.77 | — |
| 4 | Cart, pickup | pass — subtotal 10.90 + fee 0.00 + tax 0.87 = **11.77** | `02-cart-pickup.png` |
| 5 | Cart, delivery | pass — fee 2.00, total **13.77**, tax on subtotal | `03-cart-delivery.png` |
| 6 | Checkout requires a session | pass — redirected to Sign in | — |
| 7 | OTP request + verify (dev mode) | pass — 6-digit code pre-filled, led to Pickup details | — |
| 8 | Checkout details prefilled from the account | pass — name "Sokha", +85512345678, wallet $32.50 | `04-checkout.png` |
| 9 | Place order | pass — `SC-CA44X3`, CONFIRMED, QR pickup code, timeline | `05-order-placed.png` |
| 10 | Orders list | pass — new order on top, Active/Past filter | `06-orders.png` |
| 11 | Cancel (CONFIRMED only) | pass — confirm dialog, status CANCELLED, "Nothing was charged" | `07-cancel-dialog.png`, `08-cancelled.png` |
| 12 | Points after the order | pass — Rewards showed 101 pts, wallet unchanged at $32.50 (not paid from balance) | — |

Not exercised today: reward redemption, wallet top-up, delivery address entry,
staff-side advance (the `/orders/:id/advance` route is disabled — `demoAdvance:false`),
FCM banner on status change (verified in an earlier session).

## Arithmetic (checked against `backend/src/money.ts`)

- $10.90 × 8% = 0.872 → **0.87** (round-half-up), total 11.77 ✓
- Delivery: 10.90 + 2.00 = 12.90, tax still on the subtotal only → **13.77** ✓
- Points: 11 at pickup (subtotal), 13 at delivery (total incl. fee) ✓

## Defects found in this pass

1. **Dialogs are pink.** ~~`AlertDialog` inherits Material 3 `surfaceContainerHigh`
   from `ColorScheme.fromSeed(plum)`~~ — **fixed and re-checked on the device**: a
   `dialogTheme` with `AppColors.surface` + `surfaceTintColor: transparent` now
   renders white with the app's Inter styles (`docs/screens/07-cancel-dialog.png`).
2. **The `location` glyph is a person.** It is used for the store row, the cart's
   "Pickup at/deliver from", and the store block on the order detail — a head-and-
   shoulders silhouette where a pin belongs. Either the atlas region is wrong or
   the wrong key is used everywhere.
3. **Success copy contradicts the timeline.** The banner says "We sent it straight
   to the kitchen" while the status is CONFIRMED and "In the kitchen" is still a
   future step.
4. **Category chips clip at the right edge** with no fade and no peek of the next
   chip, so it reads as a broken row rather than a horizontal scroller.
5. **Cancel banner icon is a solid disc** — the `cancel` glyph flattened by the
   atlas tint, same root cause as the earlier blobs.
6. **Back from the confirmation lands on an empty cart**, not Home or Orders.
7. Rewards and the timeline still draw 34px atlas glyphs as solid silhouettes.

## Business rules that block a real launch (not app bugs)

- **Delivery fee.** The app charges $2.00; the restaurant's own site advertises
  "Free Delivery" on all four branch cards. Confirmed live in the cart.
- **Dev OTP is visible on screen.** Correct for `OTP_DEV_MODE=1`; the shipped
  build must not point at a dev API.
- **No order modification** and cancel stays open through PREPARING (server rule).
- The dev DB already holds several never-finished test orders for the demo
  account, so the Orders list is not representative of a clean account.

## Driving the device (harness notes)

- `input tap` frequently does nothing on this device; a **350 ms press**
  (`input swipe x y x y 350`) registers reliably. Always allow one frame before
  screenshotting — a shot taken during the press shows the ripple, not the result.
- One input per shell call; two in one call loses the second.
- The phone was in use during part of the pass (it dropped to the launcher and
  Developer Options mid-run). If the foreground changes by itself, stop rather
  than queue more taps.

## Sign-in pass — runbook (2026-11-10, NOT yet run on device)

The app's sign-in screen changed shape (phone **and** Telegram). Run:

```bash
tool/device-pass.sh            # or: tool/device-pass.sh <adb-serial>
```

It refuses to start unless a device is attached, `GET /health` answers, and
`adb reverse tcp:4000 tcp:4000` is in place — the three things that fail
silently otherwise.

### What must be true on the phone

| # | Step | Expected |
|---|---|---|
| 1 | Account tab → **Sign in** | "WHAT IS YOUR NUMBER?" + Send code, `or`, **Continue with Telegram** |
| 2 | Tap Continue with Telegram | Telegram opens the **Sushi Chef Ops** chat |
| 3 | Press **Start** | Bot replies "✅ Signed in"; the app finishes on its own within ~2 s |
| 4 | Profile sheets | Name sheet ("Skip" allowed), then phone sheet ("Not now" allowed) |
| 5 | Account tab | Telegram display name, "No phone number yet", points 0 |
| 6 | Kill and reopen the app | Still signed in (token in secure storage) |
| 7 | Orders and Rewards | Load normally; no "sign in with your phone" wording |

### Evidence level

- Everything except steps 1–7 is **verified**: server routes, MySQL rows, the
  real Telegram bot handshake, the Flutter polling loop (unit-tested), and the
  same screen rendered in the Flutter web build.
- Steps 1–7 are **not verified**: `adb devices` was empty on 2026-11-09 and
  2026-11-10, `adb mdns services` listed nothing, USB showed no device, and every
  previously paired wireless endpoint timed out. Do not report this pass as done
  until these lines have screenshots in `docs/screens/`.

## Accessibility pass (2026-11-10) — code + test verified, not device verified

Found by inspecting the shared widgets rather than the screens:

| Element | Was | Now |
|---|---|---|
| `TextAction` (Use a different number / Cancel / Skip / Rewards) | ~25 px tall — the tap target was the text | `minHeight: 48`, announced as a button |
| Account settings rows | ~40 px tall, no affordance that they open something | `minHeight: 48` + a `›` chevron on tappable rows |
| Sign-in phone / code fields | Unlabelled for screen readers; no autofill | `Semantics(label:)` + `AutofillHints.telephoneNumber` / `oneTimeCode`, `onSubmitted` verifies |
| Name / phone sheets | No autofill hints | `AutofillHints.name` / `telephoneNumber` |
| QR images | Announced as "qr code" | "Account code for +855…" / order code |

`test/a11y_test.dart` pins the sizes and the button semantics: 4 tests, and the whole suite is
**21 tests**. `flutter analyze` stays at the 2 known `push.dart` deprecations.

### Android build — root cause found

Two attempts (18m, 16m) failed identically. The daemon log names the culprit, and it is not
Gradle's own repositories:

```
Could not download io.flutter:arm64_v8a_debug / x86_64_debug
  Could not get resource 'https://storage.googleapis.com/download.flutter.io/...'
    > Read timed out
```

Flutter publishes its engine jars on `storage.googleapis.com/download.flutter.io`. Measured
from this machine: the host answers in 1.3 s and a 1 MB range transfer runs at **~580 KB/s**,
so it works — just slowly enough that Gradle's default 30 s *stall* timeout aborts, retries, and
aborts again.

Three attempts, three different failures, which is the useful part:

| Attempt | Duration | Error |
|---|---|---|
| default timeouts | 18m | `Read timed out` |
| socketTimeout 600s | 2h15m | `Connection reset` |
| — | — | raising the timeout only makes the wait longer |

Measured from this network: `storage.googleapis.com` ~**115 KB/s** and resetting;
`storage.flutter-io.cn` (Flutter's documented mirror) ~**677 KB/s** and stable. The Gradle cache
already held `flutter_embedding_debug` and `armeabi_v7a_debug` — only the arm64/x86_64 engine
jars ever failed.

So the build is:

```bash
FLUTTER_STORAGE_BASE_URL=https://storage.flutter-io.cn \
  flutter build apk --debug --target-platform android-arm64
```

`--target-platform android-arm64` also halves the download (the phone is arm64; no x86_64 jar).
`android/gradle.properties` keeps a *sane* timeout (180 s / 60 s / 3 retries) rather than the
10-minute value that produced the 2h attempt.

**Result: `✓ Built build/app/outputs/flutter-apk/app-debug.apk` (92 MB, 44 min, mostly
downloads).** The Android target is therefore proven with the new dependencies. Inspected with
`aapt2`:

| Check | Result |
|---|---|
| package / sdk | `com.sushichef.sushi_chef`, `targetSdk 36` |
| plugins compiled in | `fluttersecurestorage` (94 refs), `urllauncher` (49) |
| Telegram package visibility | `<queries>` lists `org.telegram.messenger` and `org.telegram.messenger.web` |

The APK is ready to install the moment the phone is reachable (`adb install -r`, ~4 min over
wireless). Only the 7-step on-device sign-in checklist above remains unverified.

## Release APK against the local API — full journey (2026-12-06)

Built `app-release.apk` (25.8 MB, arm64, upload-key signed) with
`--dart-define=API_BASE=http://192.168.11.90:4000` and installed it on the TECNO KL5.
This is the **first pass on a release build**, and the first over the phone's own Wi-Fi
(`192.168.11.87` → Mac, no `adb reverse`). 11:32–11:34, inside opening hours, store BKK1.

Evidence: `docs/screens/release-01-home.png` … `release-14-checkout-scrolled.png` (14 files).

| # | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | Home on release build | pass — "HELLO, SV-IT-KHET.", brand photo, **Phnom Penh · BKK1** | `release-01-home` |
| 2 | Menu | pass — 129 dishes, photos, chips, search field | `release-02-menu` |
| 3 | Add from the row `+` | pass — "1 in cart", snackbar, cart bar $11.77 | `release-03-added` |
| 4 | Cart, pickup | pass — 10.90 + 0.00 fee + 0.87 tax = **11.77**, "Earn 11 points" | `release-04-cart-pickup` |
| 5 | Cart, delivery | pass — fee 2.00, tax still on subtotal → **13.77**, 13 points | `release-05-cart-delivery` |
| 6 | Checkout | pass — name/phone prefilled, wallet toggle **disabled at $0.00** | `release-06-checkout` |
| 7 | Place order | pass — `SC-U86ZHG`, CONFIRMED, QR, timeline; `POST /api/orders` 201 | `release-07-placed` |
| 8 | Order detail totals | pass — 10.90 + 0.87 = 11.77, branch address, 6 Dec · 11:33 | `release-08-detail-bottom` |
| 9 | Orders list | pass — new order top, older PREPARING order below | `release-09-orders` |
| 10 | Cancel (CONFIRMED) | pass — white dialog, "any wallet payment refunded" | `release-10-cancel-dialog` |
| 11 | Cancelled state | pass — CANCELLED, "Nothing was charged", `POST …/cancel` 200 | `release-11-cancelled` |
| 12 | Points after cancel | pass — back to **7 pts** (the order's 11 were reversed) | `release-12-rewards` |
| 13 | Account | pass — name, phone, $0.00, payment code, "No wallet activity yet." | `release-13-account` |

Also confirmed live: `POST /api/devices` (FCM token upsert) and a **status-change push banner
"SC-U86ZHG · Cancelled"** on a **release** build — earlier push evidence was debug only.

### Regressions checked — the 2026-11-09 defects stay fixed

- Success copy now reads "Order placed / Follow the status below"; no "sent it straight to the
  kitchen".
- `AlertDialog` renders white with the app's type, not pink (`release-10`).
- Cancel banner is a plum ring with an X, not a solid disc (`release-11`).
- `location` glyphs read as pins at this size (`release-04`, `release-08`).
- Category chips fade at the right edge instead of hard-clipping (`release-02`).

### Defects found in this pass

None that are functional. Two nits only, both examined in code afterwards:

1. **Rewards rows are correctly disabled when unaffordable** — `_RewardRow` uses
   `points >= reward.pointsCost` to pick a plum100 fill + plum700 label, `onTap: null`, and a 0.4
   opacity icon, which is what `release-12-rewards` shows. Nit: the label still reads "Redeem",
   so a filled shape with a verb can read as tappable at a glance. "Need 43 more" would say it
   plainly, but nothing is broken and no server call can be made.
2. **Snackbar + OS notification for the same status change is deliberate**, not a leak:
   `RootShell._onOrderEvent` calls `showAppSnack()` *and* `AppNotifications.show()` on purpose,
   guarded by `_lastStatus` so each change is announced once. It reads as duplication only
   because both are visible while the app is in the foreground.

### Re-checked and NOT a defect

The "Earn N Sushi Club points" line looked half-covered by the Place-order button in
`release-06-checkout`, but that is just the unscrolled top of the checkout `ListView` — scrolling
to the end shows the full totals card above the button (`release-14-checkout-scrolled`:
6.50 + 0.52 tax = **7.02**, "Earn 7 Sushi Club points"). `Scaffold.bottomNavigationBar`
correctly shrinks the body; no extra bottom inset is needed.

### Not exercised

Sign-in was **not** observed being typed: the user signed in themselves after the
reinstall, so the session was already present at launch. What was verified afterwards is
step 6 of the sign-in runbook — `am force-stop` + relaunch still lands on
**"HELLO, SOKHA."**, so the token really is in secure storage
(`release-16-restart-signed-in`). Telegram deep link, name/phone sheets, reward
redemption, wallet top-up and delivery address entry were out of scope for this pass.

### Bug found afterwards, and fixed: a cancelled order kept a live "Start preparing" ticket

Found by accident — the phone's notification shade still showed the Telegram staff card
for the order cancelled in this pass. Reading the code confirmed it:

- `POST /orders/:id/cancel` called `notifyOrder()`, which fans out to **SSE + FCM for the
  customer only**.
- `announceOrder()` (the staff Telegram card) was called on **create** and nothing else.
  So the kitchen held a ticket reading *"Order confirmed"* with a live **🍳 Start preparing**
  button for an order the customer had already dropped.

Fix: extracted the card-rewrite logic in `backend/src/telegram.ts` into `syncCards()` (used
by the existing `advance()`), added `announceOrderUpdate(orderId)`, and called it
fire-and-forget from the cancel route. `nextStatus()` already returns `null` for
`CANCELLED`, so the rewritten card drops its keyboard.

Verified on the device, same chat, both cases side by side (`release-15-staff-chat-cancel`):

| Order | Cancelled | Card now reads |
|---|---|---|
| `SC-U86ZHG` | before the fix | **"New order · Order confirmed"** with a live *Start preparing* button |
| `SC-NWZMH6` | after the fix | **"Cancelled"**, no button |

`npx tsc --noEmit` clean; `npm test` **86/86**, 0 skipped.

### Bug found afterwards, and fixed: Home never shows the active-order banner on a cold start

Spotted while checking whether an admin status change reaches the phone: Home showed no
"your order is …" banner even though the signed-in account had **8 active orders**.

`_HomeScreenState._reload()` ran once, from `didChangeDependencies`, and captured
`session.isSignedIn` at that moment. That callback fires **before**
`SessionController.restore()` finishes, so a cold start evaluated it as `false` and set `_orders`
to an already-completed **empty** future. Nothing refetched when the session arrived, so the
banner could not appear until something else bumped `ordersRefreshToken` (placing or cancelling
an order inside the app). This is the same trap already recorded for `OrderFeed` in `shell.dart`
("didChangeDependencies fires once, before restore sets the token").

Fix: `HomeScreen` now watches the session (`addListener`/`removeListener` in
`didChangeDependencies`/`dispose`) and calls `_reload()` when it changes. `flutter analyze` stays
at the 2 known `push.dart` infos; **21/21 tests** pass.

**A/B verified on the device**, same account, same cold start, same scroll position:

| Build | Below "Choose delivery ›" |
|---|---|
| without the listener | membership card directly — **no banner** (`release-17-banner-before`) |
| with the listener | **`Your order is confirmed · SC-SUVMZH · Pickup at BKK1`** (`release-18-banner-after`) |

Worth recording: the banner lives *below the fold*, so it is invisible in every full-screen
Home capture. My first "the banner is missing" reading was therefore weak evidence — the honest
proof is the A/B above, not the fold.

### Offline behaviour — audited and hardened (2026-12-06)

Method: kill the API, cold-start the app, restart the API. Repeat.

| Scenario | Before | After |
|---|---|---|
| Cold start offline, Chef's Picks | "Menu unavailable. Is the API running?" + Try again — **already correct** (`release-19`) | unchanged |
| Cold start offline, store strip | bare **"Phnom Penh"** with a "Change" affordance that lied | **"Branch unavailable"** (danger) + **Retry** (`release-21`) |
| Cold start offline, account | read as **signed-out guest** ("WELCOME") although the token was kept | one **pull-to-refresh** restores `SUSHI CLUB MEMBER · HELLO, SOKHA.` without an app restart (`release-22` → `release-23`) |
| Warm, API gone, menu already loaded | list stays, no staleness hint | unchanged — still the known residual |

Root cause of the guest-looking start: `SessionController.restore()` deliberately keeps the token when
`/me` fails (only 401/403 clear it), so `isSignedIn` stays false until something calls `refresh()`.
That something was only app-resume, and a customer staring at "WELCOME" never resumes. Home's
pull-to-refresh and both retry cards now call `_retryEverything()`, which reloads the data *and*
re-attempts the session when `Api.instance.token != null && !isSignedIn`.

`flutter analyze` stays at the 2 known `push.dart` infos; **21/21 tests**; rebuild installed and
verified on the KL5.

### Two things that looked like bugs and are not

- **"The Orders tab is missing today's orders."** It is not. The list is newest-first per
  signed-in account, and it was correct: that account's newest active order is `SC-SUVMZH`
  (9 Nov). My comparison was wrong — I filtered the *admin* list by `contactName`, which mixes
  several test users, because orders snapshot the name in use at the time ("Migration Test",
  "Telegram Test").
- **"The admin status change did not reach the phone."** The test was invalid: `SC-8NKJ4U` is
  not that account's order (it belongs to a different test user who also snapshots the name
  "Sokha"), so the phone had nothing to announce. Note that `_onOrderEvent` intentionally
  ignores the *first* event it sees for an order (`previous == null`), so a change to an order
  the app has not loaded yet is silent by design.

### Business rule re-confirmed

Delivery is charged **$2.00** while the restaurant's own site advertises "Free Delivery" on all
four branch cards. Still an open decision, not an app bug.
