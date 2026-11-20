# Moving the API from SQLite to MySQL

**Status: done and verified on 2026-11-09.** The API runs on MySQL and both
clients (storefront + Flutter app) read and write through it. See
§7 for what was checked.

Both clients already shared one database — they are HTTP clients of this API,
nothing is cached on either side (see `mobile-app/docs/DATA_PARITY.md`). This
document covers the switch from the SQLite file to MySQL, keeping the data.

## 1. Which MySQL

The machine's own MySQL runs on **3306** with a root password this project does
not know (and should not). Rather than touch it, the project runs its own
instance on **3307** with data under `backend/.mysql/` — separate port, separate
socket, separate data directory, so the two cannot conflict:

```sh
./scripts/mysql-local.sh start    # init on first run, then start
./scripts/mysql-local.sh status
./scripts/mysql-local.sh stop
```

Then create the database and application user (root on this instance has no
password, and it binds 127.0.0.1 only):

```sh
ROOT_NO_PASSWORD=1 MYSQL_PORT=3307 ./scripts/mysql-bootstrap.sh
```

That script creates database `sushichef` (`utf8mb4` — required for Khmer),
creates user `sushichef@localhost` with a generated password, rewrites **only**
`DATABASE_URL` in `backend/.env`, and connects as the new user to prove it works.

**To use the machine-wide server on 3306 instead**, run the same bootstrap
without the two overrides — it then asks for your root password at the mysql
prompt. Nothing else changes.

## 2. Create the tables

```sh
npm run db:migrate          # prisma db push against the new database
```

(`db push` rather than `migrate dev`: Prisma's migrate needs to create a shadow
database, and the application user only owns `sushichef`. If you want versioned
migrations later, create the shadow DB by hand and add `shadowDatabaseUrl`.)

## 3. Bring the data across

```sh
npm run db:copy:sqlite      # dry run: npm run db:copy:sqlite -- --dry-run
```

The copy runs in dependency order and prints a source/target count per table;
any mismatch sets a non-zero exit code. It handles the two SQLite encodings that
would otherwise land wrongly in MySQL — dates are stored as epoch-milliseconds
integers, booleans as 0/1.

`prisma/seed.ts` remains the authoritative reference data; `npm run db:reset`
wipes and reseeds if you would rather start clean.

## 4. Verify before trusting it

```sh
./scripts/mysql-local.sh status                 # running + table count
npm test                                        # 71 unit tests — no DB needed
npm run dev                                     # watch for connection errors
curl -s localhost:4000/health | head -c 200
curl -s localhost:4000/api/menu | python3 -c "import json,sys;d=json.load(sys.stdin);print(len(d['items']),'items',len(d['categories']),'categories')"
```

Expect `129 items 16 categories`. Then reload the storefront and pull-to-refresh
the app: both read the same rows, so a price edit in `/admin` must show in both.

## Rollback

`backend/.env` is the only runtime switch (the pre-migration file is kept as
`backend/.env.sqlite.bak`):

```sh
# put the old line back
DATABASE_URL="file:./dev.db"
npx prisma generate
npm run dev
```

`prisma/dev.db` is untouched by all of the above, so the SQLite path stays
working until you deliberately delete it.

## What changed in the schema

- `provider = "mysql"`.
- Free text is `@db.Text` — Prisma's MySQL default is `VARCHAR(191)`, which would
  truncate dish descriptions, kitchen notes and addresses:
  `MenuItem.description`, `Order.address`, `Order.note`, `OrderItem.note`,
  `Reward.description`.
- `DeviceToken.token` is `VARCHAR(255)`: FCM registration tokens run past 191 and
  a unique index on 191 would reject the longer ones.
- Everything else keeps Prisma's defaults; enum-like fields stay `String` and are
  still validated in code, as before.

## Known gaps after the switch

- **Phone is a `unique` VARCHAR(32)** and the API normalises it in
  `src/routes/auth.ts`. MySQL's default collation is case-insensitive, which is
  harmless for digits but means `+855 12 345 678` and `+85512345678` are only
  equal if you normalise first — the route already does.
- **Dates lose SQLite's "everything is UTC millis" simplicity.** MySQL
  `DATETIME` has no timezone; Prisma writes UTC and reads it back as UTC, and the
  store-hours logic in `src/hours.ts` works on `Asia/Phnom_Penh` minutes rather
  than on stored timestamps, so opening hours are unaffected.
- **No versioned migrations yet** (`prisma/migrations/` is empty). Add them before
  a second environment exists, or schema changes will drift between machines.

## 7. What was verified on 2026-11-09

| Check | Result |
|---|---|
| `prisma validate` + `db push` | schema created, 13 tables |
| `db:copy:sqlite` | 25 users · 4 stores · 16 categories · 5 rewards · 3 art · 129 items · 60 orders · 72 order items · 8 cards · 27 wallet rows · 11 redemptions · 1 device · 70 OTP codes — every table `ok`, exit 0 |
| Values, not just counts | demo account `+85512345678` → balance 3250, points 101 (identical to SQLite); `item_sn9` = 1090; art rows keep `corners,logo,footer` |
| Charset | `utf8mb4` database + columns; Khmer `អុក` round-trips as 3 chars / 9 bytes |
| Dates | an OTP written at 21:54 local stored as `14:54 UTC` — no timezone skew |
| API read | `/health` ok, `/api/menu` 129/16, `/api/stores` 4, `/api/page-art` returns the monument row |
| API write (update) | `PATCH /api/admin/items/item_sn9` price 1090→1190 → MySQL row and **both clients** showed $11.90; reverted to 1090 |
| API write (insert) | `POST /api/orders` → `SC-79CAPF` 201 with `OrderItem.note` (`extra wasabi`) and totals 1090 + 87 = 1177 |
| Constraints | duplicate category slug → the API's own `409 {"error":"slug_taken"}`, no driver error leaked; `/api/orders` for a closed branch → `400 store_closed` with `lastOrderAt` |
| Unit tests | 71 pass |

Two client defects surfaced during this work and were fixed:

- **The app signed the customer out whenever `/me` failed for any reason**, not
  just an expired token — an API restart mid-checkout deleted the stored token
  (`lib/state.dart`). Now only 401/403 ends a session, and `RootShell` retries the
  session on mount and on resume. Verified: launched the app with the API down,
  brought the API back, and the session restored itself without another OTP.
- **The Android app was not locked to portrait** and letterboxed when rotated
  (fixed earlier in the same session).
