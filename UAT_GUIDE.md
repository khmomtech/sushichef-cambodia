# Sushi Chef Cambodia — User Acceptance Testing (UAT) guide

Version 1.0 · 7 December 2026 · prepared for KAKNNEA

This is the script for proving the delivered system does what the business asked
for, before it is turned on for real customers. Every case below is written
against the code that is deployed today — the status names, button labels, fees
and error codes are the real ones, not a sketch.

Run the cases in order. Each case has a **Result** box: write `Pass`, `Fail` and
the order/reward code you used, or `N/A` with a reason. A case only passes if
every numbered expectation holds.

---

## 1. Where to test

| Surface | URL / location | Who uses it |
|---|---|---|
| Storefront (web) | https://sushichef.kaknnea.com | Customer |
| Staff panel | https://sushichef.kaknnea.com/admin | Branch manager, Owner |
| API health | https://sushichef.kaknnea.com/health | Everyone (diagnostics) |
| Android app | release build with `API_BASE=https://sushichef.kaknnea.com` | Customer |
| Staff Telegram | one group per branch (BKK1, Boeng Kok, Toul Kok, Toul Tompoung) | Branch staff |

**Opening hours are part of the test.** Branches open 08:00, close 22:00, last
order 21:30. Outside those times checkout answers `store_closed` and the branch
dropdown says “closed now”. Plan most cases for 08:00–21:30, and run **C-08**
deliberately outside it.

### Accounts

| Role | How to sign in | Where the password is |
|---|---|---|
| Customer | Telegram sign-in (storefront: *Continue with Telegram*; app: same) | — |
| Owner — Sothea KHET, all branches | phone `016 264 343` + password | handover password, issued separately |
| Branch manager (BKK1) | phone `010 913 913` + password | same |
| Branch manager (Boeng Kok) | `086 913 913` | same |
| Branch manager (Toul Kok) | `087 913 913` | same |
| Branch manager (Toul Tompoung) | `081 913 913` | same |
| Branch manager (Chroy Changvar) | `093 680 690` | same |
| Owner (break-glass) | *Use the shared admin token instead* | `ADMIN_TOKEN` in `/opt/sushichef/backend/.env.production` |
| Branch staff (Telegram) | being a member of the branch group | — |

Any phone format is accepted (`010913913`, `010 913 913`, `010-913-913`, `+855 10 913 913`);
they all reach the same account. The original one-off passwords are in
`/root/sushichef-staff-accounts.txt` on the server (`-rw------- root`) — read it, hand each one to
its manager, delete it. Everyone should change it from **Password** in the top bar.

**Re-run the automated check** before a release and after any account or branch change:

```bash
node scripts/verify-staff-logins.mjs     # 6 accounts × 5 phone shapes, branch clamping, entitlements
node scripts/verify-customer-login.mjs   # what /health advertises, reviewer number, forged token
```

Both are read-only against production and exit non-zero on a failure; `BASE=` points them at
another host. Everything below is the human pass over the same ground.

> Only one process may long-poll the Telegram bot. Do not run the API on a
> developer laptop at the same time as production — both get
> `409 Conflict: terminated by other getUpdates request` and orders stop
> reaching the groups.

---

## 2. Who is being tested

| Actor | What they are responsible for |
|---|---|
| **Customer** | Browsing, signing in, ordering, tracking, cancelling before the kitchen starts, rewards, deleting their account |
| **Branch staff** | Seeing the order card in their branch group and moving the order through the kitchen |
| **Branch manager** | Their own branch’s orders and customers in the panel; cancelling an order |
| **Owner** | Menu, categories, branches, decorations, staff accounts, activity log |
| **System** | Prices and validates orders, sends Telegram cards, pushes status changes, keeps the audit trail |

### Use cases, at a glance

```mermaid
flowchart LR
  C(["Customer"])
  S(["Branch staff"])
  M(["Branch manager"])
  O(["Owner"])
  T(["Telegram bot"])
  P(["Staff panel"])

  C --> UC1(["Browse menu & hours"])
  C --> UC2(["Sign in with Telegram"])
  C --> UC3(["Place a delivery order"])
  C --> UC4(["Place a pickup order"])
  C --> UC5(["Track order status"])
  C --> UC6(["Cancel before kitchen"])
  C --> UC7(["Redeem a reward"])
  C --> UC8(["Delete my account"])

  S --> UC9(["Read order card in branch group"])
  S --> UC10(["Advance order status"])

  M --> UC11(["Sign in to the panel"])
  M --> UC12(["See only own branch"])
  M --> UC13(["Cancel an order"])

  O --> UC14(["Edit menu & prices"])
  O --> UC15(["Manage branches & groups"])
  O --> UC16(["Manage staff accounts"])
  O --> UC17(["Read activity log"])

  T --> UC9
  T --> UC10
  P --> UC11
  P --> UC12
  P --> UC13
  P --> UC14
  P --> UC15
  P --> UC16
  P --> UC17

  UC3 -.->|«include»| UC2
  UC4 -.->|«include»| UC2
  UC5 -.->|«include»| UC2
  UC7 -.->|«include»| UC2
  UC3 -.->|«include»| UC18(["Bot posts card to branch group"])
  UC4 -.->|«include»| UC18
  UC10 -.->|«include»| UC19(["Customer notified (push / live)"])
```

### The order lifecycle — this is what most cases check

```mermaid
stateDiagram-v2
  [*] --> CONFIRMED: order placed (points awarded)
  CONFIRMED --> PREPARING: 🍳 Start preparing
  PREPARING --> READY: 📦 Packed / ✅ Ready for pickup
  READY --> DELIVERING: 🛵 Out for delivery (delivery only)
  READY --> COMPLETED: 🏁 Complete (pickup)
  DELIVERING --> COMPLETED: 🏁 Complete
  CONFIRMED --> CANCELLED: customer or panel cancels (points reversed)
  COMPLETED --> [*]
  CANCELLED --> [*]

  note right of CONFIRMED
    Only CONFIRMED can be cancelled.
    Once the kitchen starts, cancelling is refused.
  end note
```

---

## 3. Reference numbers for checking results

Use one dish, e.g. **The Snak Roll — $10.90**, so the expected totals are known.

| Mode | Subtotal | Delivery fee | Tax (8%) | Total | Points earned |
|---|---|---|---|---|---|
| Delivery, 1 × $10.90 | $10.90 | $2.00 | $0.87 | **$13.77** | 13 |
| Pickup, 1 × $10.90 | $10.90 | $0.00 | $0.87 | **$11.77** | 11 |

- Tax is 8% of the subtotal, rounded to the cent. Pickup is never charged the
  delivery fee. The server prices the order — the browser’s figure is only an
  estimate and must match.
- **Points** are 1 per whole dollar of the **total**, rounded down, awarded when
  the order is placed, and reversed if it is cancelled.
- Order codes look like **`BKK1-261207-003`** = branch code · Phnom Penh business
  day · running number. Each branch numbers its own day from 001.

---

## 4. Customer cases (storefront + app)

### C-01 Browse the menu without an account
1. Open https://sushichef.kaknnea.com in a private window.
2. Open **Menu**.
**Expect:** 129 dishes across 15 categories, prices in USD and a pill for each
category that has dishes. 77 dishes have a photo; the rest show a category
illustration with a caption — that is the fallback, not a broken image. Search
filters live. No sign-in prompt to look.
- Result: ____________

### C-02 Sign in with Telegram
1. Go to **My account**, then **Continue with Telegram**.
2. Telegram opens `@sushichef_ops_bot`; press **Start**.
3. Return to the browser (the page polls; no reload needed).
**Expect:** signed in within ~5 seconds, your Telegram first name on the account
screen, no code to type. A link used twice answers “that sign-in link expired”.
- Result: ____________

### C-03 Cart adds up
1. Add 2 × The Snak Roll.
2. Open **Cart**.
**Expect:** subtotal $21.80, tax $1.74, delivery estimate $2.00, total $25.54.
Changing quantity updates immediately; removing a line empties the cart.
- Result: ____________

### C-04 Delivery order, end to end
1. Signed in, cart has 1 × $10.90, proceed to **Checkout**.
2. Choose **Delivery**, fill street address and phone, keep **BKK1**.
3. Press **Place order** once.
**Expect:**
- Confirmation shows a code `BKK1-<today>-NNN` and a total of **$13.77**.
- Only **one** order is created (press twice → the second is a no-op).
- Points on the account increase by exactly **13**.
- The branch’s Telegram group receives a card with that code, the items, the
  total, your name and phone, and a **🍳 Start preparing** button.
- Result: ____________

### C-05 Pickup is free
1. Same as C-04 but choose **Pickup**.
**Expect:** no delivery fee; total **$11.77**; card in the group says `PICKUP`.
- Result: ____________

### C-06 Track the order
1. Open **Orders** (or *Track this order* from the confirmation).
2. While the order is open, ask the tester with the staff chat to advance it.
**Expect:** the status changes without a page reload —
*Order confirmed → In the kitchen → Packed → On the way → Delivered*
(pickup: *Ready for pickup → Collected*). The timeline shows who moved it and
when.
- Result: ____________

### C-07 Cancel — allowed once, then refused
1. Place a delivery order and cancel it from **Orders** while it is still
   `CONFIRMED`.
2. Place another and let staff press **🍳 Start preparing**, then try to cancel.
**Expect:** first cancel succeeds, status becomes `Cancelled`, the 13 points are
taken back. Second attempt is refused with *too late to cancel* and the order
stays `In the kitchen`.
- Result: ____________

### C-08 Outside opening hours
1. After 22:00 (or before 08:00), fill a cart and press **Place order**.
**Expect:** an inline alert saying the branch is closed — not a silent failure —
and no order is created. Branch dropdown labels read “closed now”.
- Result: ____________

### C-09 Reorder
1. From a completed order press **Reorder**.
**Expect:** the same dishes and quantities land in the cart at the prices from
that order, and the cart opens. At checkout the **server** re-prices to today’s
menu, so the total can differ from the old receipt — that is correct. Try it
with a dish that has since been removed from the menu and record what happens
(the cart accepts it; the question is whether the order is refused with a clear
message).
- Result: ____________

### C-10 Redeem a reward
1. Ensure the account has enough points (50 buys Free Edamame).
2. Open **Account → rewards**, press **Redeem**.
**Expect:** points drop by exactly the reward’s cost, a one-time code appears
(“Show it at the counter”), and redeeming twice in two tabs never goes negative —
the second attempt is refused.
- Result: ____________

### C-11 Delete my account (Play Store requirement)
1. In the app: **Account → Close your account → Delete my account**, confirm.
2. On the web, do the same at `/account`; also open
   https://sushichef.kaknnea.com/account-deletion signed out.
**Expect:** signed out immediately; signing in again creates a fresh account with
no points; past orders are still visible in the branch’s sales records with the
name and phone used at the time. The public page lists steps, what is deleted and
the 10-year order retention.
- Result: ____________

### C-12 Signing in when the browser blocks the pop-up
1. In a browser that blocks pop-ups (iOS Safari with the default settings, or open the site inside
   Facebook/Instagram), press **Continue with Telegram**.
2. Wait for the button to read *Waiting for Telegram…*.
**Expect:** a link **“Telegram did not open? Tap here.”** appears under the button and opens
`https://t.me/sushichef_ops_bot?start=auth_…`; pressing **Start** there still signs the shop tab in
within a few seconds. Without the link the customer would sit on *Waiting* until the attempt times
out.
- Result: ____________

---

## 5. Branch staff cases (Telegram)

### S-01 The card lands in the right group
**Precondition:** each branch has its own group set in **Branches → Telegram**.
1. Place one order for BKK1 and one for Toul Kok (C-04 twice, different branch).
**Expect:** each card appears **only** in its branch’s group, with the right code
prefix (`BKK1-…`, `TLK-…`). The owners’ chats also see it. A branch with no group
falls back to the owners.
- Result: ____________

### S-02 Move an order from the group
1. In the BKK1 group, press **🍳 Start preparing**.
2. Then **📦 Packed**, then **🛵 Out for delivery**, then **🏁 Complete**.
**Expect:** the same message updates in place each time (no new card), the button
changes to the next step, and **Complete** is the last one (no button after it).
The customer sees each change live (C-06), and a push if the app is closed (P-01).
- Result: ____________

### S-03 Commands are branch-scoped
1. Send `/whoami` in the BKK1 group → names BKK1.
2. Send `/orders` → only BKK1’s orders.
3. In a **different** branch’s group, press the button on a BKK1 order card.
**Expect:** the press is refused; the card does not change. A branch group gets no
bot reply to ordinary conversation (staff talk to each other freely).
- Result: ____________

---

## 6. Branch manager cases (panel)

### M-01 Sign in and stay in your lane
1. Open https://sushichef.kaknnea.com/admin, enter `010 913 913` + password.
**Expect:** signed in for 12 hours; the bar shows **BKK1**; only the tabs for
your branch’s work are offered — **Items, Categories, Branches, Art, Slider and
Staff are hidden**.
- Result: ____________

### M-02 Only your branch’s orders
1. Open **Orders**.
**Expect:** only BKK1 orders; the branch filter is locked. A Toul Kok order is
invisible, and asking the API for it directly returns `404`/`403 forbidden_store`.
- Result: ____________

### M-03 Cancel correctly credits back
1. Cancel a `CONFIRMED` order from the panel.
**Expect:** status `Cancelled`, the customer’s points return to the pre-order
value, and the order appears in **Activity** as a cancel by that manager.
- Result: ____________

### M-04 The panel on the phone a manager actually carries
1. Open https://sushichef.kaknnea.com/admin on an Android phone (or set a 390 px wide window) and
   sign in as `010 913 913`.
2. Check the top bar: the name, **View storefront**, **Password** and **Lock** are all on screen,
   and the page does not scroll sideways.
3. On **Orders**, scroll the table itself to the right and press **PREPARING**.
**Expect:** the tab list becomes a row across the top; the table scrolls inside its card while the
page itself stays put; the status buttons are reachable and work.
- Result: ____________

### M-05 A customer's own cancel shows who did it
1. As a customer, place an order and cancel it from `/orders` (the **Cancel order** button next to
   **Reorder**).
2. As the branch manager, open that order in **Orders**.
**Expect:** status `CANCELLED` and a **History** row reading `CONFIRMED → CANCELLED` with the
customer's name and `(customer)`. It must not read *No panel changes yet*.
- Result: ____________

---

## 7. Owner cases (panel)

### O-01 Change a price and see it everywhere
1. **Items** → open a dish → change the price → save.
2. Reload the storefront menu and place an order with that dish.
**Expect:** new price on the menu immediately; the server charges the new price
even if the cart was filled at the old one (the server re-prices).
- Result: ____________

### O-02 Add a dish, with a photo
1. **Items → New**: name (English + Khmer), category, price, description.
2. Upload a JPEG/PNG/WebP up to 4 MB.
**Expect:** dish appears in its category on the storefront. A file larger than
4 MB answers `file_too_large` (413); a renamed PDF answers `unsupported_image`
(415); a PNG renamed `.jpg` answers `content_type_mismatch` (415).
- Result: ____________

### O-03 Categories and order codes
1. **Categories**: add one, try deleting a category that still has dishes.
2. **Branches**: change BKK1’s **Order code** to a code another branch already
   uses, save; then change it back.
**Expect:** delete is refused while dishes remain; the clash answers *code taken*
and keeps the old code. A new code affects only future order numbers.
- Result: ____________

### O-04 Telegram group per branch
1. **Branches → BKK1 → Telegram group**: paste a wrong id and save; then paste
   the real id.
**Expect:** wrong id is refused (`telegram_chat_not_found`); the real one is saved
and the row shows the group title. A group the bot is not in is flagged
**BOT MISSING**.
- Result: ____________

### O-05 Staff accounts
1. **Staff → New**: create a STAFF for one branch.
2. On their row, **Reset link**; open the link in a private window; set a new
   password; try the same link again.
3. As that person, change your own password from the bar.
**Expect:** the reset link works once, expires after an hour, and the second use
is refused. After a password change, every other session is rejected on its next
request — no waiting for a token to expire.
- Result: ____________

### O-06 Activity log
1. Open **Activity** after O-01…O-05.
**Expect:** one row per change with a human diff (e.g. `Price $6.50 → $6.60`),
who did it and when. Passwords never appear.
- Result: ____________

### O-07 Decorations and hero slider
1. **Art**: disable the event, then enable it with dates around today.
**Expect:** the motif disappears/appears on the storefront within a reload; a
finished event shows nothing (nothing is “always on” unless it has no dates).
2. **Slider**: edit a slide’s title, then drag the slides into a new order.
**Expect:** the home page reflects both immediately; a reorder that leaves out a
slide is refused and the old order survives.
- Result: ____________

### O-08 Every way a staff member might type their number
1. Sign out, then sign in six times using the same account written six ways: `010913913`,
   `010 913 913`, `010-913-913`, `85510913913`, `+855 10 913 913`, `+85510913913`.
2. Then try one wrong password once.
**Expect:** all six shapes sign in to the same person and the same branch; the wrong password is
refused with *wrong number or password*, not a silent failure. Check the same with the owner number
`016 264 343`.
- Result: ____________

---

## 8. System cases

### P-01 Push notification with the app closed
1. Install the app signed in as the test customer, allow notifications.
2. Kill the app (do not force-stop it — that blocks push).
3. Have staff advance the order.
**Expect:** a notification arrives within ~10 seconds saying the new status.
Denying notifications must not break anything else.
- Result: ____________

### P-02 Live update while the app is open
1. Keep the app on **Orders**; advance the order from Telegram.
**Expect:** the screen changes by itself. After a network drop and return, it
re-reads instead of showing a stale status.
- Result: ____________

### N-01 Production hygiene
1. `curl -s https://sushichef.kaknnea.com/health`
2. `curl -s -o /dev/null -w '%{http_code}' https://sushichef.kaknnea.com/api/me`
3. `curl -sI https://sushichef.kaknnea.com/ | grep -i strict-transport`
**Expect:** `hoursEnforced:true`, `demoAdvance:false`, `wallet.topUp:false`,
`auth.devCode:false`, `admin.enabled:true`; `/api/me` answers `401`; HSTS present.
- Result: ____________

### N-02 Backups
1. On the server: `ls -lh /var/backups/sushichef/`
**Expect:** a `db-<today>.sql.gz` and `uploads-<today>.tar.gz` from this morning;
`gzip -t` on the dump passes.
- Result: ____________

---

## 9. Known limitations — do not log these as defects

| Limitation | Why | Status |
|---|---|---|
| Phone sign-in only works for the Play reviewer number | no SMS provider is contracted, so `/health` advertises `auth.phone:true` with `reviewOnly:true` and any other number gets `503 otp_unavailable`. The phone field is hidden on the storefront | by design until an SMS provider is contracted |
| A phone sign-in is only tested with `099 000 012` | that is the number Play reviewers were given; its code is returned in the response | by design |
| Wallet top-up does nothing | the demo top-up is disabled on purpose in production | by design |
| Branch map has no pins | `Store.lat/lng` are not set for Chroy Changvar; the other four have them | to do |
| Branch names show in English in the Khmer UI | `Store.nameKm` is filled for all five; `Store.addressKm` is not | partly done |
| Chroy Changvar's cards go to the owners' group | the branch has no Telegram group of its own yet | to do |
| No rate limiting on public endpoints | only the per-phone OTP throttle and 5 login attempts / 15 min | accepted for launch |
| “Closed now” labels need a reload after 08:00 | labels are fetched on page load | cosmetic |
| The book contains a few test orders | `TLK-*`, `BKK1-*` and `BOK-*` from 7 Dec are internal testing, not customer traffic | delete before the shop goes live |

---

## 10. Sign-off

| Case range | Result | Tester | Date | Notes |
|---|---|---|---|---|
| C-01 … C-12 | | | | |
| S-01 … S-03 | | | | |
| M-01 … M-05 | | | | |
| O-01 … O-08 | | | | |
| P-01, P-02 | | | | |
| N-01, N-02 | | | | |

Accepted by: ______________________ (KAKNNEA) · Date: ____________

Any case that fails: record the order/reward code, the exact on-screen message,
and whether it is a **blocker** (customers cannot order, staff cannot see or move
orders, money or points are wrong) or **cosmetic**.
