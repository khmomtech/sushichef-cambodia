# Admin panel

Management for everything the storefront displays. The public API is read-only;
the admin API is a separate, token-guarded prefix.

## Turning it on

```bash
# backend/.env
ADMIN_TOKEN=sushichef-dev-admin-token   # 16+ characters; change before production
```

Restart the API. `GET /health` then reports `"admin": { "enabled": true }`.

If neither a token nor any active staff account exists, **every** `/api/admin`
route answers `503 admin_disabled`. It never falls open: the failure mode of a
disabled admin API must not be an anonymous admin API.

> **The checked-in development value is a placeholder.** Rotate it before this
> runs anywhere real (`openssl rand -hex 24`).

`ADMIN_TOKEN` is the **break-glass owner credential**: it is what creates the
first staff account and what the smoke script uses. Do not hand it to staff.
Everyone else signs in with a phone number and password.

## Signing in

Open `/admin` and sign in with the phone number and password an owner set. The
session is a 12-hour JWT kept in `sessionStorage` — it survives a reload of the
tab and disappears when the tab closes. **Use the shared admin token instead** on
the sign-in screen is the `ADMIN_TOKEN` path above.

Five failed passwords for the same number within 15 minutes are refused
(`429 too_many_attempts`). A wrong number and a wrong password get the same
`401`, so the panel cannot be used to discover who has an account.

**Password** in the top bar changes your own password. It needs the current one,
so a stolen token cannot lock the real person out. A change (or an owner's reset
from the Staff tab) invalidates **every session issued before it** — the token
carries the password version it was minted against (`pv`) and the guard compares
it on every request. The tab that made the change gets a fresh token back.

**Forgotten password?** There is no SMS provider in production, so a reset travels
through a person: an owner presses **Reset** on the Staff row, copies the one-off
link and hands it over. The link opens `Set a new password`, works **once**, and
expires after an hour. Only its sha256 is stored, so it cannot be shown again —
issue a new one if it is lost. Opening it also signs that person out everywhere.

## Who can do what

Roles live on `AdminUser`; the server enforces them, the tab list only reflects
them.

| | STAFF | MANAGER | OWNER |
|---|---|---|---|
| Orders of their own branches | ✅ | ✅ | ✅ |
| Move an order through the kitchen | ✅ | ✅ | ✅ |
| **Cancel** an order (refunds wallet, takes points back) | ❌ | ✅ | ✅ |
| Menu, categories, branches, page art, homepage slider, uploads | ❌ | only with **no** branches assigned | ✅ |
| Customers of their branches | ✅ read-only | ✅ read-only | ✅ |
| Activity log | ❌ | ✅ | ✅ |
| Staff accounts | ❌ | ❌ | ✅ |

**Branch managers.** A `MANAGER` with branches ticked is a branch manager: they
run their own branch (move and cancel its orders, see its customers) but cannot
change the site menu — those routes use `requireGlobalManager`, which refuses a
manager who has branches assigned (`403 forbidden_global`). Leave a manager's
branches empty to give them the whole shop.

A `STAFF` account is created **with at least one branch**, and every order query
is clamped to those branches server-side. Asking for another branch's store id
is `403 forbidden_store`, not an empty list — "no orders" is a different answer.

Phone numbers are stored normalised (`010 913 913` and `010913913` are the same
account). Both sides go through `adminAuth.ts::normalisePhone`, which keeps digits only and folds a
`855` country code to a leading `0`, so `016 264 343`, `016-264-343`, `+855 16 264 343` and
`85516264343` all reach the same person. `src/adminPhone.test.ts` pins that down.

### Accounts in production (2026-12-07)

| Person | Role | Branches | Phone (sign-in) |
|---|---|---|---|
| Sothea KHET | `OWNER` | all | `016 264 343` |
| BKK1 Manager | `MANAGER` | `bkk1` | `010 913 913` |
| Boeng Kok Manager | `MANAGER` | `bk` | `086 913 913` |
| Toul Kok Manager | `MANAGER` | `tk` | `087 913 913` |
| Toul Tompoung Manager | `MANAGER` | `ttp` | `081 913 913` |
| Chroy Changvar Manager | `MANAGER` | `ccv` | `093 680 690` |

`AdminUser.stores` holds **store ids**, not codes. All six were given one handover password on
2026-12-07; the sheet with the original one-off passwords is `/root/sushichef-staff-accounts.txt`
(600). Re-check the whole set with `node scripts/verify-staff-logins.mjs` — it signs in as each
account with five phone formats, reads the pages each role should see, and fails loudly if one
branch's orders leak into another's list.

### Creating one account per branch

```bash
cd backend && npx tsx scripts/create-branch-managers.ts
```

For every branch that has a phone number, this creates `<Branch> Manager`
(`MANAGER`, that branch only) using the branch's own line as the login, and
prints a one-off readable password. It is **safe to re-run**: an existing number
is reported and left unchanged, so it cannot reset a password or change a role.

## Using it

| Tab | What it does |
|---|---|
| **Orders** | Newest 60, filterable by **branch** (with per-branch open counts) and by status. The action buttons are exactly the next valid statuses for that order's mode. Opening an order shows its lines and a **History** of who moved it — a customer who cancelled from their own phone appears as `(customer)`, written in the same transaction as the status flip. |
| **Customers** | Everyone who has signed in, searchable by phone, name, email or Telegram id, with order count, lifetime spend, points, wallet, last order and how they sign in. Read-only: points and wallet only move through orders and rewards. STAFF only see customers with an order at their branch. |
| **Items** | Add a dish, edit any field, toggle *Visible on the site*, delete. Filter by name. |
| **Categories** | Add, rename, delete. A category with dishes cannot be deleted. Drives the menu filters and the homepage rail. |
| **Branches** | Add, edit, delete branches including opening/closing/last-order minutes, which are what the API uses to decide whether ordering is open. Each branch also carries its **order code** (the prefix on its order numbers) and its **Telegram group** — see below. |
| **Art** | Seasonal decorations: motif, placements, date window, live/off. |
| **Slider** | Homepage hero slides: layout, eyebrow, headline lines, copy, photo, buttons, order. Drag a row (or use ↑/↓) to reorder. |
| **Activity** | The last 200 configuration changes — dishes, categories, branches, slides, staff — with who made them and a readable diff (`Price $6.50 → $6.60`). Order status changes are in the order's own History instead. |
| **Staff** | Create and edit accounts: name, phone, role, branches, password reset, disable. You cannot demote or disable yourself. |

Every write goes to the same database the storefront reads, so a change in the
panel is visible on `/menu` and `/` without a rebuild.

### Dates, and using it from a phone

Every date in the panel is **day first, Phnom Penh time**: `07/12/2026 · 10:07` means 7 December
2026, not 12 July. One helper (`stamp()` in `AdminPage.tsx`) does it for the summary, sign-ins, the
order history, the activity log and reset links; `toLocaleString()` is locale-dependent and was
rendering `12/7/2026`, which a Cambodian reader takes as 12 July. Don't bring it back.

The panel is meant to be used from a phone as well as a laptop. Under 900 px the sidebar becomes a
row of tabs, and the orders table scrolls sideways **inside its own card** (`.admin__table-wrap` is
the only scroll viewport — a `display:block` on `.admin__table` used to break the table's internal
box and put the status buttons past the right edge with nothing to scroll). Under 640 px the
signed-in name moves to its own line so **Password** and **Lock** stay on screen.

### Branch order codes

Every order number leads with the branch that took it: `BKK1-261206-007` is the
seventh order BKK1 took on 6 Dec. The middle is the business day in Phnom Penh,
the last is a running number that **each branch counts separately** — BKK1's
001 and Toul Kok's 001 both exist.

| Branch | Code |
|---|---|
| BKK1 | `BKK1` |
| Boeng Kok | `BOK` |
| Toul Kok | `TLK` |
| Toul Tompoung | `TTP` |

The field is 2–6 letters or digits, unique, and is editable in the branch form
(a branch with no code numbers under `SC`). Changing it only affects **future**
orders: printed codes are strings on the order and stay readable, and the
support bot, AI and STT prompts all accept the old `SC-` shapes.

### Branch Telegram groups

Each branch has its own staff group, so a kitchen sees its own tickets and
nobody else's. The group id is stored **on the branch**, not in `.env` — an
owner can add or move a group without a redeploy.

1. Create the group and add `@sushichef_ops_bot` to it.
2. Send `/whoami` in the group; the bot answers with the chat id *and* the
   branch it now speaks for.
3. Paste that id into **Branches → Telegram group**. The save is checked against
   Telegram: a bad id, or a group the bot was removed from, is refused with the
   fix in the message.

A branch with no group falls back to the owner chats in `TELEGRAM_CHAT_IDS`, so
no branch is ever silently unannounced. The Telegram column shows the group by
name, and flags **bot missing** if the bot is ever kicked out.

## Refusals worth knowing about

The API refuses rather than silently doing something destructive:

| Response | Meaning |
|---|---|
| `409 category_not_empty` | The category still has dishes. Move or delete them first. |
| `409 item_in_orders` | The dish appears on past orders. Hide it with the *Visible* toggle instead of deleting. |
| `409 store_has_orders` | A branch with order history cannot be deleted. |
| `409 slug_taken` | Another category already uses that slug. |
| `400 too_late_to_cancel` | Only `CONFIRMED` orders can be cancelled. |
| `400 invalid_status_for_mode` | e.g. `DELIVERING` on a pickup order. `allowed` lists the valid ones. |
| `403 forbidden_store` | A branch login asked for another branch's order or customer. |
| `403 forbidden_global` | A branch-scoped manager tried to change the menu, a branch, the hero or a photo upload. |
| `403 forbidden` | The action is above the caller's role (e.g. STAFF cancelling). |
| `400 secondary_link_incomplete` | A hero slide has a secondary button with no link, or a link with no text. |
| `409 code_taken` | Another branch already prints that order code. |
| `400 telegram_chat_not_found` | Telegram cannot resolve that chat id — copy it again from `/whoami`. |
| `400 telegram_bot_missing` | The group exists but the bot is not in it, so orders would never arrive. |
| `409 last_slide` | The only hero slide cannot be deleted. Switch it off instead. |
| `400 cannot_disable_self` / `cannot_demote_self` | An owner tried to lock themselves out of staff management. |
| `400 password_unchanged` | The "new" password is the current one. |
| `400 not_a_person` | The shared `ADMIN_TOKEN` has no password to change. |
| `404 invalid_reset` / `409 reset_used` | The reset link is unknown, expired or already spent. |
| `413 file_too_large` | A photo over 4 MB. Resize before uploading. |
| `415 unsupported_image` / `content_type_mismatch` | Only PNG, JPEG and WebP are accepted, and the bytes must match the declared type. |

## Moving an order

Status changes made in the panel call the same notifier as a staff button press
in Telegram, so an open app receives it over SSE and a closed one gets an FCM
push. The panel is not a separate, quieter path.

Every panel status change also writes an `OrderEvent` — from → to, who, and
when — **inside the same transaction as the status write**, so a crash cannot
leave a status nobody is accountable for. Opening the order shows that history;
the `ADMIN_TOKEN` path records as `ADMIN_TOKEN (owner)`.

Configuration changes (menu, categories, branches, slides, staff) go through
`audited()` (`backend/src/audit.ts`), which writes an `AuditLog` row in the same
transaction as the change. Passwords are never logged — only "Password reset".

## Verifying it

```bash
cd backend && bash scripts/admin-smoke.sh
```

Creates a throwaway category and dish, exercises create/rename/hide/delete, checks
that a non-empty category is refused, checks an invalid order status is refused,
and confirms the row counts return to their starting values. It writes to the
development database only.

```bash
cd backend && npx tsx scripts/e2e-business.ts
```

Plays the real path end to end against a running API: a new customer signs in by
OTP, orders a live dish for pickup, the retry does not double-charge, the BKK1
manager sees the order and Toul Kok does not, the manager moves it
CONFIRMED → PREPARING → READY → COMPLETED, the customer sees COMPLETED and earned
points, the order history names the manager, and a second order cancelled by the
manager takes its points back. Staff logins come from `STAFF_PHONE` /
`STAFF_PASSWORD` (BKK1) and `OTHER_STAFF_PHONE` / `OTHER_STAFF_PASSWORD` (Toul
Kok), defaulting to the local branch managers; `API_BASE` picks the API. It needs
`OTP_DEV_MODE=1` (i.e. `npm run dev`) and leaves real orders in the dev database.

## Photos

Dish photos and hero-slide photos can be **uploaded** from the panel
(*Upload a photo* next to the URL field). Files are checked by their bytes (PNG,
JPEG or WebP; 4 MB max), renamed to `<name>-<random>.<ext>` and stored under
`backend/public/uploads/`, which is served at `/uploads/<file>`.

What gets saved in the database is that **path**, not an absolute URL, so the
same row works on localhost, staging and production. The storefront resolves it
through `mediaUrl()`; `/branding/…` keeps pointing at the storefront's own
`frontend/public/branding/` folder.

The URL field still accepts `/menu/<code>.png` (the archived supplier photos)
and any absolute `https://` URL.

## Khmer copy

The storefront has a language switch (English / ខ្មែរ). Everything on the menu
side can carry both languages:

- **Dishes** — the item sheet has *Name in Khmer* and *Description in Khmer*
  under the English fields. The dish list marks every row with a small `KM`
  tag: solid means the Khmer name is filled in, hollow means it is not, and the
  panel head counts how many dishes are translated (`3 of 129 dishes have a
  Khmer name`).
- **Categories** — the category sheet has *Name in Khmer*, used by the menu's
  category bar, the section headings and the eyebrow on each dish card.

A blank Khmer field is stored as `NULL` and the site falls back to the English,
so translation can happen a few dishes at a time without ever showing a blank
row. The API also matches Khmer text in `GET /api/menu?q=`, so a customer typing
Khmer finds the dish.

Other chrome (buttons, headings, footer) is translated in
`frontend/src/lib/strings.ts` — that file is code, not panel content.

## Still missing

- No image **editing** of an existing photo: re-frame by uploading again (the
  upload step crops and downsizes before it stores).
- No self-service **forgotten** password without an owner: the Staff tab issues a
  one-off reset link (no SMS provider exists), so the owner is still in the loop.
- The storefront cart is still local state; only the menu, categories, branches,
  orders, customers and homepage slides are wired to the database.
- Khmer copy exists for dishes and categories only — hero slides, branches and
  page-art titles are English-only.
