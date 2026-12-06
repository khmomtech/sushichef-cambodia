# Brown App → Sushi Chef Clone Spec

Reverse-engineered from the three BROWN reference screenshots in `../resources/`.
Every rule below is a **pattern to port**, not a visual to copy. Brown's identity
(warm cream, serif, product photography) is replaced with the Sushi Chef plum system.

---

## 1. What makes the Brown app feel like Brown

| # | Pattern | Why it works |
|---|---|---|
| 1 | **One decision per screen-fold.** Hero = "Start my order". Everything else is a link. | Removes choice paralysis on first open. |
| 2 | **Store strip is always visible**, above the fold, as `STORE ‹ Change ›`. | Ordering starts with *where*, not *what*. |
| 3 | **Pickup is the primary action, delivery is secondary.** Filled button vs. outline/link. | Coffee is a walk-in habit; delivery is the exception. |
| 4 | **"Your usual" / "Made just your way" block** with a one-tap Reorder. | The fastest possible path to the second order. |
| 5 | **Money is ambient, not a tab you have to find**: balance + points sit in a split row on Home. | Removes "do I have enough?" friction. |
| 6 | **Membership card is a full-bleed dark block** with the balance as the largest type on the screen. | Makes the wallet feel like a bank card, not a number. |
| 7 | **Barcode/payment-code CTA is the only gold element** on the Pay screen. | One thing to show the cashier. |
| 8 | **5-tab bottom bar with a live cart bar floating above it.** | Persistent cart access without a floating action button. |
| 9 | **Status banner ("Your order is preparing")** on Home, tappable through to tracking. | Keeps the open order in sight without a badge hunt. |
| 10 | **Serif display headings, sans-serif for everything functional.** | Editorial warmth up top, legibility where it matters. |

## 2. Screen inventory (mirrors Brown's 5 tabs)

Bottom navigation: **Home · Menu · Orders · Rewards · Account**

### Home — first open (guest)
- Logo wordmark + account circle (top row)
- Store strip: `Pickup · Phnom Penh · Demo store` + `Change`
- Hero: serif 2-line headline + product art
- Primary filled CTA `Order pickup` → Menu (pickup mode)
- Text link `Choose delivery` → Menu (delivery mode)
- `Chef's picks` — 1 large card + `View menu ›`
- `Sushi Club · 80 points` row
- Bottom bar

### Home — returning (authenticated)
- Greeting eyebrow + `What are you craving?`
- Two-up `Pickup` / `Delivery` toggle (filled = selected)
- **Active order banner**: `Your order is preparing · SC-XXXX · Pickup at BKK1 ›`
- Membership row: `Sushi Club · 80 points` → `View rewards ›`
- `Chef's picks` carousel + `Order your favorites again ›`

### Menu
- Sticky store strip + search field
- Category tabs, horizontally scrollable, underline indicator
- Section header `Fresh favorites`
- Item row: 96px icon/photo tile · name · `8 pieces · Salmon, avocado` · price · circular `+`
- Floating cart bar `View cart · 2 items` / `$10.50`
- Tap item → product sheet (qty stepper, notes, `Add · $X`)

### Orders
- Segmented `Active` / `Past`
- Active order card: code, store, mode, status timeline (Confirmed → Preparing → Ready → Collected)
- Past order cards with `Reorder`

### Rewards
- Points hero (large number) + `Explore rewards`
- Reward list: title, cost in points, `Redeem` (disabled when balance is short)
- Wallet split: `Cash balance $12.50` | `85 pts`

### Account
- Name / phone
- Wallet: balance + `Top up` + transaction list
- Saved store, order history shortcut, language (EN/KH), sign out

### Pay (folded into Account in v1)
Brown gives Pay its own tab. Sushi Chef's mockups use 5 tabs already spent on
Home/Menu/Orders/Rewards/Account, so wallet + payment code live inside Account
with the same dark membership card treatment.

## 3. Design tokens (ported from `frontend/src/styles/theme.css`)

| Token | Value | Use |
|---|---|---|
| `plum900` | `#4A0F63` | Membership card, pressed states |
| `plum700` | `#7A345E` | Primary buttons, active tab, prices |
| `plum500` | `#8E4062` | Hover / accents |
| `plum100` | `#F7E9EF` | Selected chips, tinted blocks |
| `cream` | `#FBF7F2` | Page background (Brown's warmth, plum-keyed) |
| `surface` | `#FFFFFF` | Cards |
| `ink` | `#111111` | Headings |
| `inkMuted` | `#595563` | Secondary text |
| `line` | `#E5E7EB` | Dividers |
| `gold` | `#E0A82E` | Points / status accent only |

Radii: 8 / 12 / 16 / 24. Spacing scale: 4 / 8 / 12 / 16 / 24 / 32 / 48.
Type: display serif for hero + section headers (28–40px, height 1.15),
Inter for UI (13–17px). Prices always `.00` two decimals.

## 4. Money rules (must match the web app exactly)

Source of truth: `frontend/src/lib/cartTotals.ts`

- Delivery fee: fixed **$2.00**
- Tax: **8% of subtotal**
- Total: subtotal + fee + tax
- Storage: **integer cents** everywhere on the wire (`priceCents`)

## 5. API contract (backend/, Fastify)

```
POST /api/auth/request-otp   { phone }              → { ok, devCode }
POST /api/auth/verify        { phone, code }        → { token, user }
GET  /api/me                                        → { user }
PATCH /api/me                { name?, email? }      → { user }
GET  /api/stores                                    → [{ id, name, city }]
GET  /api/menu?category=&q=                         → { categories, items }
GET  /api/menu/:id                                  → { item }
GET  /api/orders                                    → { orders }
POST /api/orders             { mode, storeId, items[], name, phone, address?, note? }
                                                    → { order }
GET  /api/orders/:id                                → { order }
POST /api/orders/:id/advance                        → { order }   (demo kitchen)
POST /api/orders/:id/cancel                         → { order }
GET  /api/rewards                                   → { points, rewards }
POST /api/rewards/:id/redeem                        → { user, reward }
GET  /api/wallet                                    → { balanceCents, points, transactions }
POST /api/wallet/topup       { amountCents }        → { balanceCents }
```

Auth: `Authorization: Bearer <jwt>`, 30-day expiry, subject = user id.
OTP: 6 digits, 5-minute lifetime, single use, returned as `devCode` in dev only.

## 6. Evidence levels

- **Ports from existing code**: brand tokens, cart totals, menu prices, icon atlas — *code-verified*.
- **Ports from screenshots**: layout, hierarchy, interaction order — *image-verified*.
- **Not exercised yet**: real payment, real SMS OTP, push notifications, offline mode.

---

## 7. Corrections after running the real app (device-verified)

Captured from `kh.com.brown.app` on the TECNO KL5 (Android 14) on 2026-11-09.
These supersede the earlier assumptions in §1–§2 where they conflict.

| # | What the live app actually does | What I had assumed |
|---|---|---|
| 1 | **Greeting is the hero**: `សួស្តីបង សុធា!` ("Hello Sokha!") in a large serif, top of the page. No photo hero at all. | A big product photograph |
| 2 | Header row is `ក្រុមសមាជិក / BROWN Member` (eyebrow + wordmark) with **two** circular outline buttons on the right: **QR scan** and **notifications**. | One account avatar |
| 3 | A white **membership card** sits directly under the greeting: `0/100 GOLD BEANS · លម្អិត →`, a thin progress bar, one line of tier copy, then a divider and **two mini tiles** — `កាត $0 · 0P →` and a gold-tinted `រង្វាន់ 0 →`. | A one-line "points" row |
| 4 | Below the card: **two promo tiles** (orange / yellow) with product photography and a label each. | — |
| 5 | Section `មានអ្វីថ្មីថ្លៃនេះ?` ("What's new?") is a **horizontal card carousel with captions underneath**. | A vertical list |
| 6 | A **dark pill FAB** sits bottom-right above the tab bar: QR glyph + `ស្កេន` (Scan). | nothing |
| 7 | Tab bar active state = **gold ring around the icon** + coloured label. Icons are 2px line art, ~24px. | Tint-only active state |
| 8 | Palette is **warm cream** (`#FAF6F0`-ish) with near-black brown ink, gold accent and dark-brown primary. Corners 16–20px, hairline `#EDE6DD` borders. | cool white background |
| 9 | Khmer is primary copy; English only in the wordmark. Numerals stay Latin. | English-only |

### Applied to the clone

- Home rebuilt as: eyebrow + wordmark, QR + notifications circles, store strip,
  `Hello, {name}.` hero, membership card with progress + two mini tiles, then picks.
- Tab bar gained the **gold ring** on the active tab (label stays plum for contrast —
  gold-on-cream is ~2:1, which fails).
- `Scan` FAB deliberately **not** copied: there is no dine-in QR flow in this backend yet.
  A stub button would be a lie.

### Not yet confirmed on device

- Rewards and Account tabs of the real app (only Home was captured).
- Whether the Scan FAB is a global action or Home-only.
- Behaviour when signed out (the capture was an authenticated session).

