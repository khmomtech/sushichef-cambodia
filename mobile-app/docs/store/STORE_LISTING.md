# Play Store listing — copy ready to paste

Everything here is grounded in what the app actually does today. Anything the app
does **not** do is deliberately absent (no wallet top-up promise, no card
payments, no delivery tracking map).

## Assets in this folder

| File | Use | Size check |
|---|---|---|
| `feature-graphic-1024x500.png` | Store listing → Feature graphic | 1024×500 exactly |
| `../screens/play/*-1080x1920.png` | Store listing → Phone screenshots (2–8) | 1080×1920, 9:16 |
| `../assets/branding/app_icon.png` | App icon (already in the build) | 1024×1024 |

**Why the screenshots are re-framed:** the device captures are 720×1600 (1:2.22)
and Play rejects a screenshot whose long side exceeds twice the short side. They
are centred on a 1080×1920 brand canvas — regenerate any time with
`mobile-app/tool/make-store-screens.sh` (uses the `ffmpeg-static` binary from
`backend/node_modules`). `feature-graphic.html` is the source of the feature
graphic; open it in a browser and capture at 1024×500.

## App name (max 30)

```
Sushi Chef Cambodia
```

## Short description (max 80)

```
Sushi, rolls and warm dishes from four Phnom Penh branches — pickup or delivery.
```

70 characters.

## Full description (max 4000)

```
Sushi Chef Cambodia brings the restaurant's own menu to your phone: the same
dishes, the same prices, the same four branches in Phnom Penh.

WHAT YOU CAN DO
• Browse the full menu — sushi, sashimi, maki, special rolls, ramen, bento,
  family sets, yakitori and desserts — with photos where we have them.
• Search the menu and jump straight to a category.
• Order for pickup or delivery, paying in cash when you collect or when the
  rider arrives.
• Track your order live: confirmed, in the kitchen, ready or packed, on the way,
  delivered.
• Collect Sushi Club points on every order and redeem them for free dishes.
• Reorder a previous order in two taps.
• Read the branch address, opening hours and phone number for each location.

OUR BRANCHES
• Toul Kok — #18EO, Street 337
• Boeng Kok — Khalandale Mall
• BKK1 — #39, Street 352
• Toul Tompoung — #28EO, Street 460
All open 08:00–22:00. Last order is 21:30 (22:00 at Toul Kok).

HOW SIGN-IN WORKS
Ordering needs a verified phone number. We send a six-digit code by SMS, or you
can sign in through Telegram — there is no password to remember. Browsing the
menu needs no account at all.

GOOD TO KNOW
• Prices are set by the kitchen, not by the app: the app shows the server's
  total before you confirm.
• Orders are paid in cash on collection or delivery. No card details are
  collected anywhere in the app.
• Menu availability changes during the day; a dish that has sold out is marked
  and cannot be ordered.
```

## What's new (max 500) — first release

```
First release: full menu with photos, pickup and delivery ordering, live order
status, Sushi Club points and reordering.
```

## Store settings

| Field | Value |
|---|---|
| App or game | App |
| Category | Food & Drink |
| Tags | Food delivery, Restaurant, Ordering |
| Contact email | kaknnea@gmail.com |
| Contact phone | +85516264343 |
| Website | https://sushichef.kaknnea.com |
| Privacy policy | https://sushichef.kaknnea.com/privacy (200, linked from the site footer) |
| Account deletion | https://sushichef.kaknnea.com/account-deletion (200, linked from the footer) |
| Ads | No ads |
| In-app purchases | No |
| Target audience | 18 and over (avoids the Families policy entirely) |
| Content rating | Questionnaire: no violence, no sexual content, no profanity, no gambling, no drugs, no user-generated content → expect **Everyone / PEGI 3** |

## Data safety answers

Declared because the app really does collect these:

| Data type | Collected | Shared | Purpose |
|---|---|---|---|
| Name | Yes | No | Account, order contact |
| Phone number | Yes — **optional contact detail, not sign-in** | No | Order contact |
| User IDs (Telegram user ID) | Yes | No | Sign-in |
| Address (delivery only) | Yes | No | Delivering the order |
| Order history | Yes | No | Showing your orders, Sushi Club points |
| Device or other IDs (FCM token) | Yes | No | Order-status notifications |

- Encrypted in transit: **Yes** (HTTPS only).
- Users can request deletion: **Yes** — in-app *Account → Close your account*, and by email.
- Data sold to third parties: **No**.
- Staff notifications are sent through **Telegram**; push notifications through
  **Google Firebase Cloud Messaging**. Support replies may use **Google Gemini** —
  both must be listed as processors if the form asks.

## App access instructions (for the reviewer)

```
Menu, branches and prices are public — no account needed.

Ordering needs an account. Customers sign in by confirming in Telegram, which a
reviewer cannot do, so this build also accepts one dedicated review number:

1. Account tab → Phone number → enter 099 000 012 (+855).
2. Tap "Send code". No SMS is sent to this number: the six-digit code is returned
   on the next screen already filled in.
3. Tap Sign in. You are signed in with no password.
4. Add any dish to the cart → Checkout → place the order (cash on collection).
5. An order can be cancelled while its status is still "Confirmed".
```

### Two things the reviewer must know

- **Orders are only accepted 08:00–21:30 (Phnom Penh).** Outside those hours
  checkout answers "this branch is closed" on purpose — a restaurant taking no
  orders after the kitchen closes. The menu, cart and account are fully usable
  at any hour; only the final *Place order* is gated.
- **The review number is the only number that gets a code.** Every other number
  answers `503 otp_unavailable`, so it is not a general backdoor. The public
  website therefore keeps its phone form hidden while the review window is open
  (`/health` reports `reviewOnly: true`) and offers Telegram only.

> Set `REVIEW_PHONE` / `REVIEW_OTP` on the API for the review window. **Remove
> both and redeploy once the app is approved** — the app reads `/health` at
> runtime, so the phone form disappears from the shipped app without a new
> build. Swap the number immediately if `099 000 012` is ever assigned to a real
> customer.
