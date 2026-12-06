# Deploying the API (production)

Everything the mobile app needs from the backend is served from **one HTTPS
origin**: `/api/*` for data and `/menu/*.png` for dish photos. That origin is the
`API_BASE` compiled into the app, so pick it before building the AAB.

## What the host needs

- A Linux server with Docker + Compose, and a DNS **A record** for e.g.
  `api.kaknnea.com` pointing at it.
- Ports 80 and 443 open. Caddy issues the TLS certificate on first start.

## First deploy

```bash
# 1. Secrets — the two MySQL passwords are generated, never chosen by hand.
printf 'MYSQL_PASSWORD=%s\nMYSQL_ROOT_PASSWORD=%s\nAPI_DOMAIN=%s\n' \
  "$(openssl rand -hex 16)" "$(openssl rand -hex 16)" api.kaknnea.com > .env

# 2. API environment.
cp backend/.env.production.example backend/.env.production
#    Fill in JWT_SECRET (openssl rand -hex 32), ADMIN_TOKEN, CORS_ORIGINS,
#    TELEGRAM_*.  Do NOT set OTP_DEV_MODE / DEMO_ADVANCE / WALLET_TOPUP_DEMO /
#    ORDERS_IGNORE_HOURS on a public host.
#    TELEGRAM_CHAT_IDS is the owners' chats; each branch's own group id lives in
#    the database (Admin -> Branches -> Telegram group), so a new group needs no
#    redeploy — but it does need `prisma migrate deploy` on a fresh host.

# 3. Build and start.
docker compose up -d --build

# 4. Schema + menu data (first run only; both are idempotent).
docker compose run --rm api npx prisma db push
docker compose run --rm api npx tsx prisma/seed.ts

# 5. Prove it.
curl -sf https://api.kaknnea.com/health
```

## Verify the hardening actually took effect

```bash
# Should be "production":{...} with pushEnabled/auth flags, NOT dev flags.
curl -s https://api.kaknnea.com/health | jq '{hoursEnforced,pushEnabled,wallet:.wallet,auth:.auth}'

# A forged/absent token must be 401.
curl -s -o /dev/null -w '%{http_code}\n' https://api.kaknnea.com/api/me
# -> 401

# A 500 must not leak Prisma text.
# (Trigger once by pointing DATABASE_URL at a wrong port and reading the body.)
```

## Updating

```bash
git pull
docker compose up -d --build api
docker compose run --rm api npx prisma db push   # only when the schema changed
```

## Nightly backup (add to the host's crontab)

```bash
docker compose exec -T db mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" sushichef \
  | gzip > /var/backups/sushichef-$(date +%F).sql.gz
```

## Then the app

```bash
cd mobile-app
flutter build appbundle --release --dart-define=API_BASE=https://api.kaknnea.com
# build/app/outputs/bundle/release/app-release.aab
```

A release build without that define deliberately resolves to
`api-base-not-configured.invalid`, so a mis-built AAB fails loudly instead of
pointing at someone's laptop.

## Known gaps in this server (deliberately not changed yet)

- `POST /wallet/topup` still credits money with no payment when
  `WALLET_TOPUP_DEMO=1` — keep it unset.
- A single shared `ADMIN_TOKEN` guards `/admin`; there is no per-person login.
- No rate limiting; the OTP throttle is per-phone only.
- `authed` does not re-check `deletedAt`, so a soft-deleted account's 30-day
  token stays valid until it expires.
