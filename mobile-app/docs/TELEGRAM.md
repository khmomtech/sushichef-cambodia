# Telegram bot integration

## Review: what a bot can and cannot do here

The app has no back-of-house surface. The customer client's "Advance kitchen step (demo only)"
button has been **removed** (including its `DEMO_TOOLS` build flag), so the Telegram bot is now the
only way staff move an order. The `/api/orders/:id/advance` route still exists for the smoke suite and
as a fallback if Telegram is unavailable.

| Option | Verdict |
| --- | --- |
| **Staff ops bot** (chosen) | New order → staff chat with one button to move it along. Replaces the demo control with a real workflow, needs no new app, works on any phone. |
| Customer notifications via Telegram | Possible but wrong fit: customers order from the app and already get FCM. Asking them to install Telegram to hear about a $4 order adds a step, and Telegram delivery is not guaranteed for people who never opened the bot. |
| Customer notifications via SMS | The realistic alternative for Cambodia, but it costs money per message and needs an SMS gateway. Worth doing later; unrelated to this bot. |
| Mini App (Telegram Web App) | Full ordering UI inside Telegram. Heavy for the value, and duplicates the Flutter app. Not now. |

**Scope decision: advance only, no cancel.** Cancelling refunds the wallet and reverses points — that
logic lives in `routes/orders.ts`. Duplicating it in the bot would be a second refund implementation
to keep in sync, which is exactly how money bugs happen. Staff can still cancel from the API until
that path is extracted.

**But the bot must still hear about a cancel.** A customer cancelling from the app used to leave the
kitchen holding a card that read *"Order confirmed"* with a live `🍳 Start preparing` button, so food
someone had already dropped could still be cooked (found 2026-12-06). The cancel route now calls
`announceOrderUpdate(orderId)`, which rewrites the existing cards via `syncCards()` and drops the
keyboard — `nextStatus()` returns `null` for `CANCELLED`. Still no refund logic in the bot: it only
draws the state the API already committed.

## What it does

- **New order** → `🆕 New order` card in the staff chat: code, mode, total, line items, customer,
  branch, delivery address, with a single inline button (`🍳 Start preparing`).
- **Button press** → moves the order through the same state machine the API uses
  (`src/flow.ts`, shared by both), edits the card to the new status, and offers the next step
  (`✅ Ready for pickup` → `🏁 Complete`, or `📦 Packed` → `🛵 Out for delivery` for delivery).
- **Customer cancels** → the same cards are rewritten to `Cancelled` with no button, so the kitchen
  stops seeing an actionable ticket. Verified on device 2026-12-06 (`docs/screens/release-15-*`).
- **Customer gets both transports** from a bot press: SSE for an open app and FCM for a killed one,
  because the bot path calls the same `publish` + `sendOrderPush` pair as the HTTP route.
- `/orders` lists active orders; `/whoami` returns the chat id; anything else prints the help line.

Implementation is **long polling**, not a webhook: no public HTTPS endpoint is needed, so it runs on a
laptop on the restaurant wifi.

## Setup (one paste)

1. In Telegram, BotFather → **Sushi Chef Ops** → *API Token*. Copy it.
2. Paste after the `=` in `backend/.env` → `TELEGRAM_BOT_TOKEN=`
3. Restart the server, then check:
   ```bash
   cd backend && node scripts/telegram-check.mjs
   ```
   It masks the token, calls `getMe`, and tells you what is still missing.
4. Add the bot to your staff group, send `/whoami` there, and put the returned id in
   `TELEGRAM_CHAT_IDS` (comma-separated for several chats). While `npm run dev` is running, the
   server also logs the id: `[telegram] message from chat <id>`.
5. Place an order — the card appears in the group.

A **group/supergroup id is negative** (`-100…`); a private chat id is positive. If the id you copy is
positive you messaged the bot directly, and only that one person will see order cards.

Telegram only reveals a chat id after someone has talked to the bot, so step 4 cannot be skipped or
automated.

## Security

- With `TELEGRAM_CHAT_IDS` empty the bot **refuses to move any order**, from any chat. `/whoami` still
  answers so setup is possible. This is a deliberate fail-closed default: a bot that anyone can add to
  a group must not be able to advance a stranger's order.
- Tokens live only in `.env` (`chmod 600`, gitignored). `/health` reports `telegram.enabled` and the
  number of allowed chats, never the token itself.
- The bot can only *advance*; it cannot refund, cancel, change prices or read other customers' data.

## Verified / not verified

Verified: the shared state machine compiles and the API routes still use it (type-check clean); the
checker script rejects a malformed token and reports a 401 from Telegram for a fake one; the bot code
no-ops safely when the token is absent (`/health` → `telegram.enabled: false`).

Verified live on 2026-11-09: `getMe` returns `@sushichef_ops_bot`; `/health` reports
`telegram: { enabled: true, staffChats: 1 }`; a real order (`SC-ETT7MW`, delivery, 2 items) posted a
card to the staff chat with no API rejection, and the POST that created it round-tripped to Telegram
in 352 ms.

**Verified — full lifecycle through Telegram.** `SC-ETT7MW` (delivery, 2 items) went
`CONFIRMED → PREPARING → READY ("Packed") → COMPLETED` on 2026-11-09. The first step was driven by
`POST /api/orders/:id/advance` (HTTP 200); the last two by **two real button presses**, each visible in
the server log as `[telegram] callback adv:<orderId> from chat 246575332`, each writing a new `status`
and `updatedAt` to the order row, and each reflected in the card text in the Telegram client. The app
on the test handset re-fetched `/api/menu` and `/api/orders` immediately after. The notify fan-out
(`publish` + `sendOrderPush`) is the same pair the HTTP route calls, so this is the real path, not a
simulation.

> **Correction.** An earlier revision of this document called the button press "unproven" after two
> taps appeared to produce no callback update, empty queue and unchanged rows. That conclusion was
> wrong: the checks had simply been read **before** the presses landed — the callbacks and the status
> writes were there a minute later. The lesson is in the timing, not the code: a negative reading of
> an asynchronous, human-driven event is only meaningful if you confirm it stayed negative.

**Verified — group delivery, and edits surviving a restart.** `SC-KDS6WC` (pickup, Toul Kok) posted
one card to the staff group *Sushi Chef Admin* (`-5453708789`, message `12`) and one to the owner's DM
(`246575332`, message `13`), both recorded in `OrderCard`. The server was then restarted — new pid, all
in-process state gone — and a press on the **group** card, clicked in a real Telegram client, produced
`[telegram] callback adv:<orderId> from chat -5453708789`, moved the order `CONFIRMED → PREPARING`, and
**edited message `12` in place** (same id, button became `✅ Ready for pickup`, still exactly one card
in the group). Before the `OrderCard` table existed, that same sequence left two cards behind.

Card ids are per chat, so a message the bot is removed from, or that a staff member deletes, is
reposted rather than silently skipped.

Independent checks that do not need a tap:

- Every payload `advance()` sends is accepted by Telegram — run
  `node scripts/telegram-payload-test.mjs`, which posts a throwaway card, edits it with a button,
  edits it again with an empty keyboard, and deletes it. All three return `ok`. This is the guard
  against defect 1 below recurring.
- `/start` and `/whoami` were received and logged (`[telegram] message … from chat <id>`), and every
  update — message or press — is now logged with its chat id and kind, so a silent handler failure is
  distinguishable from a press that never arrived.

## Defects found during the first live run

Both were invisible until a real card was sent; neither would have surfaced in a type check.

1. **Every card was rejected.** `nextButton()` built `{ text, data }`, but Telegram's inline keyboard
   field is `callback_data`. The API answered
   `Bad Request: can't parse InlineKeyboardButton: Text buttons are not allowed in the inline keyboard`
   and `call()` only warns, so the order was created, SSE fired, and **no card appeared** — a silent
   failure with a successful HTTP response.
2. **A finished order kept its button.** `editMessageText` passed `reply_markup: undefined` on the
   final step, and `JSON.stringify` drops undefined keys, so Telegram kept the previous keyboard. It
   now sends `{ inline_keyboard: [] }` to remove it.
3. **Every restart duplicated the card.** Message ids lived in a `Map`, which is emptied by any
   restart or deploy, so the next status change posted a **second** card beside the first and left the
   old one's button live (pressable on an already-completed order). Ids are now stored in the
   `OrderCard` table, one row per order **per chat**.

## Per-branch groups

Each branch has its own staff group, so the kitchen sees its own tickets and
nobody else's. The id lives on the branch row (`Store.telegramChatId`), not in
`.env`: an owner can add a group without a redeploy.

Setting one up:

1. In Telegram, create a group for the branch and add the bot (`@sushichef_ops_bot`).
2. Send `/whoami` in that group; the bot replies with the chat id **and** the
   branch it now speaks for.
3. Paste the id into **Admin → Branches → Telegram group**. The save is checked
   against Telegram: an id that does not exist, or a group the bot was removed
   from, is refused with the fix in the message. The list then shows the group
   by name with its id underneath; a branch with none reads `owners`.

   The check matters because a wrong id fails silently otherwise: the order is
   created, the announcement is dropped, and nobody notices until a ticket goes
   missing. If the bot is later kicked out of a group, the column says
   **bot missing** instead of looking healthy.

What changes once a branch has a group:

| | Before | Now |
| --- | --- | --- |
| New order | every chat in `TELEGRAM_CHAT_IDS` | that branch's group + the owners' chats |
| `🍳 Start preparing` | any allowed chat | only that branch's group (owners may still act on any branch) |
| `/orders` | all branches | that branch's active orders, headed with its name |
| Free text in the group | "Commands: …" after every message | silence — staff talk to each other |
| Order history | nothing for a Telegram move | every press records `from → to` with the presser's @username (`actorRole: TELEGRAM`) |
| Customer question answered in a branch group | all four branches listed | that branch's hours, phone and orders |

The history gap was found by placing a real order and walking it through the
BKK1 group: the order reached COMPLETED with **zero** `OrderEvent` rows, so the
panel's History and the Activity tab could not say who moved it. `advance()` now
writes the event inside the same transaction as the status change, the way the
panel's route does. Re-verified with a second real order (`TLK-261206-001`):
three events, all `@sotheakhet (telegram)`.

The order that was moved before the fix is the one row with a reconstructed
history, and it says so:

```bash
cd backend
npx tsx scripts/backfill-telegram-history.ts --code=BKK1-261206-027 \
  --telegram=246575332 --as=@sotheakhet            # dry run
npx tsx scripts/backfill-telegram-history.ts ... --apply
```

It writes **one** row (`CONFIRMED → COMPLETED`, timestamped from the order's
final write) and names the actor `@sotheakhet · reconstructed`, because only the
last transition has a timestamp worth trusting. It refuses an order that already
has history, and it deliberately does not sweep the table: 55 older rows are dev
and smoke data from before history existed, and inventing times and pressers for
them would put fiction in an audit trail.

Verified 2026-12-06 with real groups: BKK1 (`-5404553874`), Boeng Kok
(`-5523022393`), Toul Kok (`-5482496003`), Toul Tompoung (`-5469039456`).
E2E orders landed only in their own branch's group plus the owners' chats
(`OrderCard` rows: `BKK1-261206-025` → BKK1 group, `BOK-261206-003` → Boeng Kok
group), `/orders` in the Boeng Kok group listed `BOK-…` only, and a card for a
BKK1 order deliberately posted into the Boeng Kok group refused to advance it
(the order stayed CONFIRMED).

## Known limits

- One bot per restaurant. A branch with no group of its own still falls back to
  `TELEGRAM_CHAT_IDS`, so its orders are not silently unannounced.
- No authentication of *which* staff member pressed a button — anyone in the allowed chat can act.
- The bot only *advances*. Cancelling and refunding still happen from the API.
- If a staff member deletes a card, the next press reposts it with an `<b>Order updated</b>` heading,
  because the stored message id no longer resolves.
