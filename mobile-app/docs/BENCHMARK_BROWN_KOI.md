# Competitor patterns: BROWN · KOI Thé → Sushi Chef

**Status: analysis only. No code changed.** 2026-12-06.
Read with `BROWN_CLONE_SPEC.md` (the Brown port spec) and `LIFECYCLE_REVIEW.md`
(stage-by-stage comparison against Brown).

---

## 0. Evidence level — read this before quoting anything below

| Source | What I actually have | Confidence |
|---|---|---|
| **BROWN** | Three reference screenshots in `../resources/` + device captures from 2026-11-09, already written up in `BROWN_CLONE_SPEC.md` §7 and `LIFECYCLE_REVIEW.md` | **High** — seen on the device |
| **KOI Thé Cambodia** | Public Play/App Store listing (`com.karanakkoi.koithe`, 100K+ installs, 3.7★, 512 reviews) + review themes. **No UI capture.** | **Medium** — features are listed by the developer; layout is unknown |
| **Bensmart** | Nothing. Play/Bing surface an Indonesian tutoring app of the same name, which is clearly not an F&B reference. | **Blocked** — see §6 |

I have not padded KOI rows with invented screen detail. Where a KOI capability is
only known from its store description it is marked *(listed)*, not *(seen)*.

---

## 1. What we already took from BROWN (verified in code)

Not a gap list — this is the baseline, so we don't re-litigate settled ground.

| Brown pattern | Where it lives here | State |
|---|---|---|
| One decision per fold — a single hero action | `home.dart` (hero + Pickup/Delivery two-up) | ported |
| Store strip always above the fold, `Change ›` | `home.dart` store strip | ported |
| Pickup primary, delivery secondary | filled vs outlined buttons | ported |
| "Your usual" one-tap reorder | `orders.dart` Reorder → `_reorder()` in `shell.dart` | ported (from Orders; **not** on Home) |
| Money ambient: balance + points on Home | Sushi Club card | ported |
| Membership card as a full-bleed dark block | `home.dart` plum card | ported |
| Payment code is the one loud CTA | `account.dart` QR sheet | ported |
| 5-tab bar + floating cart bar | `shell.dart`, `_CartBar` | ported |
| Active-order banner on Home | `home.dart` | ported |
| QR-scan FAB / bell + notification centre | — | **deliberately not copied** (no dine-in flow; a stub is a lie) |
| Serif display headings | **rejected** — the web had already moved to uppercase Inter (see `DESIGN_PORT.md`) | divergence, evidence-based |

---

## 2. What KOI Thé does that we do not

KOI is the closest Cambodian comparable in *loyalty*, not in food: it is a
drinks chain whose app is fundamentally a **digital membership card** with a menu
attached. From the store listing *(listed)*:

| KOI capability | Why it matters | Do we have it? |
|---|---|---|
| **"Reward Bubbles"** — a stamp/collect mechanic, separate from points | A stamp is legible at low ticket size ("3 of 8"); a points balance is not | **No** — we have points-per-dollar only |
| **Membership points AND reward bubbles** as two separate balances | Two rewards vocabularies: one for spend, one for visit frequency | No — one number |
| **Physical card linkage** — "link the membership cards… check their Reward Bubbles, Membership Points" | The app must not fork from the in-store card | Partly — our QR is the account code, so in-store scanning is already the same identity |
| **Promotions feed** (new openings, seasonal) | Cheapest retention surface there is | **No** — no promo/coupon concept in the schema at all |
| **Outlet locator** (Location/Outlets) | "Where can I use this?" | Partly — `Store.lat/lng` exist, `scripts/geocode-stores.ts` exists, no map screen |
| **Pay by card or phone in store** | Cashless at counter | **No** — wallet is a demo top-up with no gateway |
| Menu as a **drink configurator** (size / sugar / ice) | Sets market expectation that a drink is customisable | **No** — see §4 |

### KOI's own reviews are the more useful data

The 3.7★ score is the warning label, and three themes map directly onto choices
we have to make:

1. *"one of the worst UI experiences… I picked up I don't know what to do. Even the
   setting location doesn't make sense. I almost just give up trying to order."*
   → A **store/location step that isn't obvious** is enough to lose the order. Our
   store strip is passive (one demo store, no picker); the moment we add multi-branch
   selection this becomes our bug too.
2. *"whenever I used my card for Koi drink, the point and balance system doesn't
   automatically update."*
   → Loyalty that lags reality destroys trust. We are structurally safe here
   (server-side points, refreshed via `/me` + SSE), and this is worth protecting in code review.
3. *"endless update loop… totally unusable."*
   → Reliability beats features. Our release APK has no remote-update mechanism to
   get stuck in, but it is a reminder that a broken build costs ratings permanently.

---

## 3. Gap matrix (grounded, not aspirational)

Legend: ✅ have · 🟡 partial · ❌ missing · *(listed)* known only from a store listing.

| Capability | BROWN | KOI | Sushi Chef today | Where |
|---|---|---|---|---|
| Store strip / branch identity | ✅ (seen) | ✅ *(listed)* | ✅ single demo store, no picker | `home.dart` |
| Branch locator / map / call | ✗ not captured | ✅ *(listed)* | 🟡 data only (`lat`/`lng`, `Store.phone`) | schema |
| Pickup + delivery modes | ✅ (seen) | 🟡 pickup-focused | ✅ both | `cart.dart` |
| Reorder | ✅ (seen) | ✗ not captured | ✅ from Orders | `orders.dart` |
| Order status tracking | ✅ (seen) | ✗ not captured | ✅ timeline + SSE + push | `order_detail.dart` |
| Cancel order | ✗ | ✗ | ✅ CONFIRMED only | `orders.dart` |
| Loyalty: points per spend | ✅ GOLD BEANS 0/100 | ✅ | ✅ 1 pt per $1 | `points.ts` |
| Loyalty: stamp/"bubble" mechanic | ✗ | ✅ *(listed)* | ❌ | — |
| Membership tiers | ✅ tier copy + progress | ✗ not captured | 🟡 progress bar to 100, no tiers | `home.dart` |
| Reward redemption with code | ✗ (display only) | ✅ *(listed)* | ✅ code dialog + `Redemption` row | `rewards.dart` |
| Wallet balance | ✅ $12.50 | ✅ (card balance) | 🟡 demo top-up only, no gateway | `account.dart` |
| In-store payment code | ✅ (seen) | ✅ *(listed)* | ✅ QR of the account | `account.dart` |
| Promotions / coupons | ✅ 2 promo tiles (seen) | ✅ *(listed)* | ❌ no model, no surface | — |
| Item options (size, add-ons) | ✅ (seen: size/sweetness) | ✅ *(listed)* | ❌ qty + free-text note only | `item_detail.dart` |
| Address book | ✗ (no delivery) | ✗ | ❌ free-text address per order | `cart.dart` |
| Order-ahead / scheduling | ✗ | ✗ | ❌ | — |
| Dine-in table QR | ✅ scan FAB | ✗ | ❌ deliberately refused | — |
| Notification centre | ✅ bell (seen) | ✗ | 🟡 OS push only, no inbox | `push.dart` |
| Language | ✅ **Khmer-first** | ✅ Khmer audience | ❌ English only | — |
| Offline / error state | ? | ? | ✅ Home `_RetryCard`, Menu "Menu unavailable" + Try again — **device-verified 2026-12-06** | `home.dart`, `menu.dart` |
| Ratings / feedback | ✗ | ✗ | ❌ | — |
| Gifting / referral | ✗ | ✗ | ❌ | — |

---

## 4. Prioritised plan

Ordered by *risk to a real launch*, not by how fun it is to build.
Effort: **S** ≤ 1 day · **M** 2–4 days · **L** ≥ 1 week.

### P0 — fix before a customer sees this app

| # | Item | Why now | Effort |
|---|---|---|---|
| 1 | **Khmer localisation** | Brown is Khmer-first; KOI's audience is Khmer. An English-only ordering app is the single biggest adoption gap, and it gets more expensive after 14 screens ship. Needs an `arb`/intl pass + font check (Inter has no Khmer; needs Noto Khmer). | L |
| 2 | ~~**Error + offline state**~~ **done, and hardened 2026-12-06** — verified by killing the API and cold-starting the app: Home's Chef's Picks shows "Menu unavailable. Is the API running?" + **Try again**, and the button recovers. Two residual gaps were then closed: the store strip used to fall back to a bare **"Phnom Penh"** (now **"Branch unavailable · Retry"**, `release-21`), and an offline cold start used to read as a **signed-out guest** because `restore()` keeps the token when `/me` fails but nothing called `refresh()` again — one pull-to-refresh now heals it (`release-22` → `release-23`). | Was listed as the app's biggest failure mode on the strength of `DATA_PARITY.md`; that note is obsolete. | S |
| 3 | **Payment decision: real gateway or no wallet** | Wallet money that can only be spent via a demo top-up is a trust trap. Either integrate ABA PayWay / Bakong KHQR, or relabel it clearly as credit earned in store. | L (gateway) / S (relabel) |
| 4 | **Delivery fee vs "Free Delivery"** | We charge $2.00; the restaurant's own site advertises free delivery. A pricing contradiction is a refund/complaint generator. | decision, then S |
| 5 | **Item options** (size, add-ons, "no wasabi") | Both competitors set this expectation; we accept only a free-text note, which the kitchen cannot total or upsell. Needs `MenuItemOption` + `OrderItem.options` JSON. | M |

### P1 — loyalty that actually retains

| # | Item | Why | Effort |
|---|---|---|---|
| 6 | **Stamp mechanic alongside points** ("Sushi Rolls" — 8 visits → 1 free roll) | KOI's Reward Bubbles exist because a small balance is a bad motivator. Cheap to add on the existing `Order` + `Redemption` tables. | M |
| 7 | **Promotions / coupon model** | Brown puts two promo tiles above the fold; we have no promo concept at all, so every campaign is a code change. A `Promotion` + `Coupon` pair unlocks the Home tile row we already have space for. | L |
| 8 | **Tiers** (e.g. 0/300/1000 pts) | Brown's GOLD BEANS is tiered progress; flat points plateau. | S–M |
| 9 | **Branch picker + map + call** | Required the moment there is more than one store; KOI's "location doesn't make sense" review is the anti-pattern. `lat`/`lng` are already seeded. | M |
| 10 | **Post-collection rating** | Turns KOI-style public 1★ into a private signal. One screen, one endpoint. | S |

### P2 — differentiation

| # | Item | Why | Effort |
|---|---|---|---|
| 11 | Order-ahead scheduling | Neither competitor does it well; strong for lunch pre-orders. | M |
| 12 | Notification centre (Brown's bell) | We push and then forget; no inbox to re-read. | S |
| 13 | Address book | Delivery repeat orders currently retype everything. | S–M |
| 14 | Gift a roll / referral | Growth lever once loyalty is stable. | M |
| 15 | Dine-in table QR | Only after a real dine-in flow exists — do not ship a stub. | L |

### Multilingual status (updated 2026-12-06)

The storefront now has a real EN/KM layer instead of the "Khmer awaiting review" placeholder:

- `frontend/src/lib/strings.ts` holds the **chrome** dictionary (nav, skip link, cart, language
  modal, footer). `frontend/src/lib/i18n.tsx` is the provider: persists the choice in
  `localStorage`, keeps `<html lang>` in sync (that drives the font fallback *and* the screen
  reader's voice), and falls back to English for a missing key.
- `frontend/tests/i18n.test.mjs` fails the build if the two dictionaries drift, if a value is
  empty/TODO, or if a "Khmer" string contains no Khmer script. Key parity matters because the
  English fallback means a forgotten key looks like a working page.
- Verified in the browser: nav `Home/Menu/Our story/Contact/My account` →
  `ទំព័រដើម/ម៉ឺនុយ/អំពីយើង/ទំនាក់ទំនង/គណនីរបស់ខ្ញុំ`, footer headings follow, survives a reload,
  and switches back cleanly. Khmer renders in Noto Sans Khmer (already imported in `theme.css`).

**Content translation — step 1 done (2026-12-06).** `MenuItem` now carries nullable
`nameKm` / `descriptionKm` (migration `20261206055259_menu_item_khmer`), `GET /api/menu` returns both
languages per dish, and the storefront picks by language through one helper
(`localizedName` / `localizedDescription`). A blank or whitespace-only Khmer value falls back to
English, so an untranslated dish can never render nameless; four tests pin that, including the
"blank cell" case. Verified live: `128` dishes, **3 Khmer** (`កាលីហ្វ័រញ៉ាស្រស់`,
`សាស៊ីមីសាល់ម៉ុន`, `សាស៊ីមីតូណា`) and the rest falling back — which is the state the kitchen
will actually be in for months.

Still open:

1. **Admin fields** for the two columns (`AdminPage.tsx` was being edited at the time, so this was
   left out deliberately rather than raced).
2. Per-language `hero-slides` copy.
3. Mobile: `flutter_localizations` + ARB — the app has no localisation at all.
4. Native Khmer read-through of `strings.ts` and of the three demo dish names. My translations are
   literal, not professional.

### Explicitly **not** copying

- Brown's QR-scan FAB (no dine-in backend; `BROWN_CLONE_SPEC.md` already refused it).
- KOI's location-setting flow (their most-complained-about screen).
- Serif display type — settled by evidence in `DESIGN_PORT.md`.

---

## 5. Where we are already ahead

Worth protecting in review, because these are the things competitors get wrong:

- **Server-side money and points** in one transaction with a conditional debit; no
  optimistic balance that can drift (KOI review theme #2).
- **Idempotent order placement** (`Idempotency-Key`), so a retried POST cannot double-charge.
- **SSE + FCM on both transports**, so a status change reaches the phone even when the
  app is closed — on the release build, verified 2026-12-06.
- **Honest failure copy** — "Nothing was charged", "price on request", no fake scan button.

---

## 6. Blockers — what I need from you

1. **Bensmart**: I could not identify it. Public search returns an Indonesian tutoring
   app. To fold it in properly, either give me the package name (`com.…`) or drop 2–3
   screenshots into `resources/` the way the BROWN captures were — the spec in
   `BROWN_CLONE_SPEC.md` was only credible because it was built from real captures.
2. **KOI**: the listing describes features but not layout. If you have the app installed,
   three screenshots (loyalty card, outlet/location, promotions) would upgrade every
   *(listed)* row above to *(seen)*.
3. **Decisions needed before P0 starts**: payment provider (ABA PayWay vs Bakong KHQR vs
   relabel), delivery fee vs the "Free Delivery" claim, and who owns Khmer copy review.
