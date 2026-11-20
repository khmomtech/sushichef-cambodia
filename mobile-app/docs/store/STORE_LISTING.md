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
All open 11:00–22:00. Last order is 21:30 (22:00 at Toul Kok).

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
| Website | https://kaknnea.com |
| Privacy policy | https://kaknnea.com/privacy (see PRIVACY_POLICY.md) |
| Ads | No ads |
| In-app purchases | No |
| Target audience | 18 and over (avoids the Families policy entirely) |
| Content rating | Questionnaire: no violence, no sexual content, no profanity, no gambling, no drugs, no user-generated content → expect **Everyone / PEGI 3** |

## Data safety answers

Declared because the app really does collect these:

| Data type | Collected | Shared | Purpose |
|---|---|---|---|
| Name | Yes | No | Account, order contact |
| Phone number | Yes | No | Sign-in by SMS code, order contact |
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

Ordering requires sign-in:
1. Open the app → Account tab → enter a Cambodian mobile number (e.g.
   012 345 678) → Send code.
2. Enter the six-digit code from the SMS. (For review, use the test number
   provided in the "App access" field: the code is delivered to that handset.)
3. Add any dish to the cart → Checkout → place the order.

Orders can be cancelled while the status is "Confirmed".
```

> Reviewer credentials: create a dedicated test phone number before submitting
> and put it in the App access field — never a staff number.
