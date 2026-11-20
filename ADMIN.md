# Admin panel

Management for everything the storefront displays. The public API is read-only;
the admin API is a separate, token-guarded prefix.

## Turning it on

```bash
# backend/.env
ADMIN_TOKEN=sushichef-dev-admin-token   # 16+ characters; change before production
```

Restart the API. `GET /health` then reports `"admin": { "enabled": true }`.

While `ADMIN_TOKEN` is unset or shorter than 16 characters, **every** `/api/admin`
route answers `503 admin_disabled`. It never falls open: the failure mode of a
disabled admin API must not be an anonymous admin API.

> **The checked-in development value is a placeholder.** Rotate it before this
> runs anywhere real (`openssl rand -hex 24`). The token is a single shared
> secret: it does not record who changed what. If more than one person needs the
> panel, replace it with staff accounts rather than sharing the secret wider.

## Using it

Open `/admin`, paste the token, press **Unlock**. The token is kept in
`sessionStorage` — it survives a reload of the tab and disappears when the tab
closes.

| Tab | What it does |
|---|---|
| **Items** | Add a dish, edit any field, toggle *Visible on the site*, delete. Filter by name. Shows "130 dishes · 130 visible" so a hidden dish is obvious. |
| **Categories** | Add, rename, delete. Each row shows how many dishes it holds; a category with dishes cannot be deleted. This list drives the menu filters and the homepage rail. |
| **Branches** | Add, edit, delete branches including opening/closing/last-order minutes, which are what the API uses to decide whether ordering is open. |
| **Orders** | Newest 60 orders, filterable by status. The action buttons are exactly the next valid statuses for that order's mode (pickup and delivery have different flows). |

Every write goes to the same database the storefront reads, so a change in the
panel is visible on `/menu` and `/` without a rebuild.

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

## Moving an order

Status changes made in the panel call the same notifier as a staff button press
in Telegram, so an open app receives it over SSE and a closed one gets an FCM
push. The panel is not a separate, quieter path.

## Verifying it

```bash
cd backend && bash scripts/admin-smoke.sh
```

Creates a throwaway category and dish, exercises create/rename/hide/delete, checks
that a non-empty category is refused, checks an invalid order status is refused,
and confirms the row counts return to their starting values. It writes to the
development database only.

## Still missing

- No audit trail: the token identifies no one.
- No image upload: dishes carry the existing `imageKey`/`imageUrl`.
- The storefront cart is still local state; only the menu, categories, branches
  and orders are wired to the database.
