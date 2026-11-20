# Order Lifecycle Review — Sushi Chef app vs BROWN Coffee app

Date: 2026-11-09. Reviewed against the running backend (`127.0.0.1:4000`), the TECNO KL5 build,
and the three BROWN screens captured on the same device.

**Evidence labels used below**

| Label | Meaning |
| --- | --- |
| **device** | Seen working on the TECNO KL5 with my own eyes (screenshot) |
| **api** | Proven by an HTTP probe against the live server |
| **code** | Read in source, not exercised |
| **not captured** | BROWN's screen was never opened during this project |

> Caveat up front: I captured BROWN's **home, membership and menu** screens. I did **not** capture
> its cart, checkout, payment or order-tracking screens. Anything below comparing those stages to
> BROWN is *domain pattern*, not image-verified parity. I am not going to dress that up as evidence.

---

## 1. The lifecycle as it actually stands

```
Browse ──▶ Item ──▶ Cart ──▶ Checkout ──▶ Pay ──▶ CONFIRMED
                                                    │
                        ┌───────────────────────────┴──────────┐
                   (pickup)                                 (delivery)
              PREPARING ─▶ READY ─▶ COMPLETED      PREPARING ─▶ READY ─▶ DELIVERING ─▶ COMPLETED
                    │                                                                │
                    └──────────────── cancel (only before READY) ────────────────────┘
```

Verified behaviour, all **api**:

- `CONFIRMED → PREPARING → READY → COMPLETED` in three advances; a fourth returns
  `400 order_finished`.
- Cancelling a `COMPLETED` order returns `400 too_late_to_cancel`.
- A second user reading *or* cancelling the order gets `404 not_found`; their list length is 0.
- Cancel + wallet refund restores balance exactly: `12.50 → 10.34 → 12.50`, points `80 → 82 → 80`.

So the state machine itself is **sound**. The problems are at the edges of it.

---

## 2. Stage-by-stage against BROWN

| # | Stage | BROWN | Ours | Verdict |
| --- | --- | --- | --- | --- |
| 1 | Browse / home | Greeting hero, QR + bell, membership card with bean progress, promo tiles, "What's new" carousel (**device**) | Eyebrow + wordmark, QR + bell, store strip, `Hello, Sokha.` hero, Pickup/Delivery two-up, active-order banner, membership card, Chef's picks (**device**) | Strong match. We add the store strip and the active-order banner BROWN's home does not show. |
| 2 | Category browsing | Horizontal category rail under the header (**device**) | Search + category chips, site order, item counts (**device**) | Match on structure; ours has search on the same screen. |
| 3 | Item detail | Modal sheet with photo, size/variant options, add (**device**) | Sheet with photo, description, qty stepper, add (**device**) | Match, minus variants. Not a gap: Sushi Chef's site publishes no variants. |
| 4 | Cart | **not captured** | Mode toggle, line rows with steppers, subtotal / fee / tax / total (**device**) | Pattern-level only. |
| 5 | Checkout | **not captured** | Contact name/phone, address block (delivery only), order note, wallet switch (**device**) | Pattern-level only. |
| 6 | Pay | BROWN uses its own wallet + QR at counter (**code** from its marketing, not captured) | Wallet debit, or pay at counter. Top-up is a **demo** with no gateway (**device**) | Ours is honest about being a demo; BROWN's is real money. Largest functional delta. |
| 7 | Confirmation | **not captured** | Order code `SC-XXXXXX`, timeline at CONFIRMED (**device**). The demo advance control has been **removed** from the customer app — staff now move orders from the Telegram ops bot (`docs/TELEGRAM.md`) | Closed. A customer can no longer advance their own order. |
| 8 | Prepare → Ready | Push notification, store-side view (**not captured**) | Server **pushes** each change over SSE: the open screen moves in ~1 s and a system notification fires (**device**); the kitchen presses a button in the staff chat | Closed on both sides. |
| 9 | Collect / Deliver | QR scan at counter (dark pill `ស្កេន` FAB on home, **device**) | Pickup orders show a **scannable QR of the order code** plus "Show this at the counter" on the order screen (**device**) | Gap closed. Delivery orders show no QR — a rider scan flow would have been invented, not modelled. |
| 10 | Complete / history | **not captured** | Active/Past segments, one-tap reorder (**device**) | Match. |
| 11 | Cancel / refund | **not captured** | Cancel with confirm dialog; wallet refund; points reversed (**api**) | Sound, but see finding H2. |
| 12 | Loyalty | GOLD BEANS `0/100` with progress bar + two mini tiles (**device**) | Points hero, progress to 100, balance + tier tiles, redeemable reward list with codes (**device**) | Match, and ours already redeems — BROWN's captured screen only displays. |
| 13 | Reorder | "Usually order" on home (**code**) | Reorder on past orders only, not on home | Minor gap. |

---

## 3. Findings

### C1 — Double-spend of wallet balance · **CRITICAL, FIXED**

Two concurrent orders (702¢ each) against a 1250¢ balance **both returned 201** and left the
balance at **−154 cents**. The affordability check ran *outside* the transaction, so both requests
read the pre-debit balance. (**api**, reproduced twice.)

Fixed by making the debit conditional inside the transaction:

```ts
const debited = await tx.user.updateMany({
  where: { id: userId, balanceCents: { gte: totals.totalCents } },
  data: { balanceCents: { decrement: totals.totalCents }, points: { increment: earned } },
});
if (debited.count === 0) throw new InsufficientBalanceError();
```

Re-probed after the fix: `A: 201`, `B: 400 insufficient_balance`, balance **548¢**, exactly one
`PAYMENT` ledger row. Suite is **42/42** green, including a new guard that the unpriced Sushi Cake
is refused with `price_on_request`.

### H1 — No opening-hours enforcement · **HIGH, FIXED**

An order placed at **02:28** returned `201`, although all four branches are 11:00–22:00.
`Store.hours` was display-only — never consulted when an order was created. (**api**, reproduced.)

Fixed by giving `Store` structured `openMinutes` / `closeMinutes` / `lastOrderMinutes` and a
single `storeStatus()` helper (`backend/src/hours.ts`). Times are deliberately **not** parsed out of
`Store.hours`: that string is human copy, and a parser would silently start rejecting real orders
the day someone rewrote it.

Evidence:

- `POST /api/orders` at **02:41 Phnom Penh** → `400 {"error":"store_closed","reason":"closed","opensAt":"11:00"}` (**api**)
- `GET /api/stores` now returns `isOpen` / `acceptingOrders` / `opensAt` / `closesAt` / `lastOrderAt` (**api**)
- 9 unit tests with an injected clock, including 10:59 closed, 21:29 open, 21:30 last-order-passed,
  22:00 closed, overnight ranges, and a UTC-vs-Phnom-Penh check (`npm test`) (**passing**)
- The app shows `Phnom Penh · BKK1 · closed` in red at 02:46 (**device**)

Demo/testing escape hatch: `ORDERS_IGNORE_HOURS=1 npm run dev` — server-side only, ignored when
`NODE_ENV=production`, and reported by `GET /health` as `hoursEnforced: false` so a demo run cannot
be mistaken for the real rule.

### H2 — Cancellation stayed open during PREPARING · **MEDIUM, FIXED**

`CANCELLABLE` was `['CONFIRMED', 'PREPARING']`. Once the kitchen has started, the customer could
still cancel and get money back while the food was being made. Now only `CONFIRMED` is cancellable;
a later attempt returns `400 too_late_to_cancel`, and the app hides the button because
`canCancel` mirrors the server rule.

Evidence: `cannot cancel once PREPARING` and `cancel works while CONFIRMED` both pass in the
API suite (**45/45**). This is a **policy choice** — if you would rather allow a short grace window
(say 2 minutes after PREPARING), say so and it becomes a timestamp comparison instead.

### H3 — Delivery fee contradicts the restaurant's own website · **MEDIUM, needs your decision**

We charge `DELIVERY_FEE_CENTS = 200`. Every branch card on `sushichefcambodia.com` says
**Free Delivery**. Either the site is out of date or we invented a fee the business does not
charge. I will not guess — say which is true and I will change the one that is wrong.

### M1 — No idempotency key on `POST /orders` · **MEDIUM, FIXED**

A client retry after a timeout (rebuild, flaky wifi) would create a **second real order and debit
twice**. Closed with an optional `Idempotency-Key` header, a `@@unique([userId, idempotencyKey])`
index, and a replay path that answers `200 { replayed: true }` with the original order.

Evidence:

- Same key twice sequentially → one order, second answer `200` with `replayed: true` (**api**)
- Same key **simultaneously** → `201 SC-75NTAN` and `200 SC-75NTAN`, same order id, **one**
  `PAYMENT` row, balance −702 exactly once (**api**)
- The app holds one key per checkout attempt and reuses it across retries (`cart.dart`), so a lost
  response cannot become a second order (**code** + unit test on key generation)

### L1–L4 — Small gaps

- ~~Notification for a closed app.~~ Now covered: **SSE** for an app that is open, **FCM** for one
  Android has killed (`docs/PUSH.md`). Verified on device — the push arrived with the process gone.
  iOS is configured in code but never built.
- No order modification (add a dish after confirming).
- No ETA anywhere in the timeline.
- 29 dishes still show the brand glyph instead of a photo (archive never recorded them).

---

## 4. What is genuinely done

- 16 categories in the site's own order, 129 items, 4 branches with real phone numbers and hours,
  77 real product photos served from `/menu/*.png`.
- Five tabs, all navigating, on the device.
- Pickup and delivery both place real orders end to end, wallet and counter payment.
- Loyalty redeem issues real codes; wallet ledger reconciles to the cent.
- Push for a killed app (FCM) — verified on device 2026-11-09.
- 47/47 API checks, 12/12 Flutter tests, `flutter analyze` clean.

### Verification commands

```bash
cd backend  && npm test                    # 9 opening-hours unit tests, clock injected
cd backend  && node scripts/smoke.mjs      # 44 API checks — needs ORDERS_IGNORE_HOURS=1 outside 11:00–22:00
cd mobile-app && flutter test              # 10 tests
```

## 5. Suggested order of work

1. ~~H1 opening-hours guard~~ — done.
2. ~~M1 idempotency key~~ — done.
3. ~~QR code on the order screen~~ — done.
4. ~~H2 lock cancellation at PREPARING~~ — done.
5. **H3 delivery-fee decision** — still needs an answer from the business, not code.
6. ~~Notifications last~~ — done: FCM for a killed app, SSE for an open one, plus the Telegram staff
   bot that now owns status changes.
7. ~~Remove or gate the "Simulate next kitchen step (demo)" control~~ — done, the control and its
   `DEMO_TOOLS` flag are gone, and `test/store_status_test.dart` fails if either comes back.

Remaining, not yet scheduled:

- **H4 `POST /api/orders/:id/advance` is authorised by the customer's own token.** No client calls it
  any more (only `scripts/smoke.mjs`), but a customer could still mark their own order `COMPLETED`
  with a hand-written request. There is no money effect — the route never touches the wallet — but it
  corrupts kitchen state. Closing it needs a staff identity the bot can prove, so it is a design
  decision rather than a one-line guard.

