# Deploying the API (production)

Everything the app needs is served from **one HTTPS origin**: `/api/*` for data,
`/menu/*.png` for dish photos, and `/uploads/*` for photos added in the panel.
The storefront and admin SPA are served from the root of that same origin, so
`VITE_API_URL` stays relative (`/api`) and no CORS allowlist is needed.
For the mobile app, that origin is the `API_BASE` compiled in, so pick it before
building the AAB.

> Current target: **https://sushichef.kaknnea.com** on `194.163.135.185`
> (Contabo VPS, root). That box already runs **nginx on :80/:443** for other
> sites, so the `web` (Caddy) service is not used there — see
> *nginx-fronted host* below. The cPanel box at `81.17.99.167` is PHP-only
> (no Node/Passenger) and cannot run this API.

## What the host needs

- A Linux server with Docker + Compose, and a DNS **A record** for e.g.
  `sushichef.kaknnea.com` pointing at it.
- Ports 80 and 443 open. Caddy issues the TLS certificate on first start.

## First deploy

```bash
# 1. Secrets — the two MySQL passwords are generated, never chosen by hand.
printf 'MYSQL_PASSWORD=%s\nMYSQL_ROOT_PASSWORD=%s\nAPI_DOMAIN=%s\n' \
  "$(openssl rand -hex 16)" "$(openssl rand -hex 16)" sushichef.kaknnea.com > .env

# 2. API environment.
cp backend/.env.production.example backend/.env.production
#    Fill in JWT_SECRET (openssl rand -hex 32), ADMIN_TOKEN, CORS_ORIGINS,
#    TELEGRAM_*.  Do NOT set OTP_DEV_MODE / DEMO_ADVANCE / WALLET_TOPUP_DEMO /
#    ORDERS_IGNORE_HOURS on a public host.
#    TELEGRAM_CHAT_IDS is the owners' chats; each branch's own group id lives in
#    the database (Admin -> Branches -> Telegram group), so a new group needs no
#    redeploy — but it does need `prisma migrate deploy` on a fresh host.

# 3. Build and start (MySQL + API + the SPA behind Caddy).
docker compose up -d --build

# 4. Schema + menu data (first run only; both are idempotent).
docker compose run --rm api npx prisma migrate deploy
docker compose run --rm api npx tsx prisma/seed.ts

# 5. Prove it.
curl -sf https://sushichef.kaknnea.com/health
```

## Verify the hardening actually took effect

```bash
# Should be "production":{...} with pushEnabled/auth flags, NOT dev flags.
curl -s https://sushichef.kaknnea.com/health | jq '{hoursEnforced,pushEnabled,wallet:.wallet,auth:.auth}'

# A forged/absent token must be 401.
curl -s -o /dev/null -w '%{http_code}\n' https://sushichef.kaknnea.com/api/me
# -> 401

# A 500 must not leak Prisma text.
# (Trigger once by pointing DATABASE_URL at a wrong port and reading the body.)
```

## Updating

```bash
git pull
# Rebuilds the SPA too; the `uploads` volume survives this.
docker compose up -d --build
docker compose run --rm api npx prisma migrate deploy   # only when the schema changed
```

## nginx-fronted host (`sushichef.kaknnea.com`, live since 2026-12-06)

`194.163.135.185` cannot hand :80/:443 to Caddy, so the SPA is static and only
`db` + `api` run in containers. Everything lives in `/opt/sushichef`.

```bash
# 1. SPA → /var/www/sushichef  (built on the workstation, relative API base)
cd frontend && VITE_API_URL=/api npm run build
rsync -az --delete dist/ root@194.163.135.185:/var/www/sushichef/

# 2. API + MySQL (the overlay binds the API to 127.0.0.1:4001 for nginx)
cd /opt/sushichef
docker compose -f docker-compose.yml -f deploy/docker-compose.vps.yml up -d --build db api
docker compose -f docker-compose.yml -f deploy/docker-compose.vps.yml run --rm api npx prisma migrate deploy

# 3. nginx (name-based vhost; the PHP site keeps default_server)
install -m 644 deploy/nginx/sushichef-security-headers.conf /etc/nginx/snippets/
install -m 644 deploy/nginx/sushichef.kaknnea.com.conf /etc/nginx/sites-available/
ln -sf /etc/nginx/sites-available/sushichef.kaknnea.com.conf /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

TLS is **webroot**, so certbot never rewrites another tenant's server block:
`certbot certonly --webroot -w /var/www/certbot -d sushichef.kaknnea.com`.

Two nginx traps already paid for here:

- **`add_header` is not inherited into a location that declares its own.** The
  `Cache-Control` rules silently dropped HSTS/nosniff from `/`, `/menu/` and
  `/assets/` until every such location included
  `snippets/sushichef-security-headers.conf`.
- **A prefix location ending in `/` makes nginx 301 `/menu` → `/menu/`.** That
  sent the SPA's menu page to Fastify, which answered 404 JSON. The photo proxy
  is a regex on the file extension (`^/menu/[^/]+\.(png|jpe?g|…)$`) so `/menu`
  stays a client route.

Backups: `deploy/backup.sh` (MySQL dump + uploads volume, 30-day retention),
cron `15 3 * * *`, output in `/var/log/sushichef-backup.log`.

Monitoring: `deploy/healthcheck.sh` runs every 5 minutes, fetching the public
`/health` through nginx and TLS — the same path a customer uses. It messages the
staff chats when the answer fails **or when the body is not the API's own JSON**
(a proxy serving the SPA's `index.html` with 200 is the failure mode a plain
status check misses), and messages again when the site recovers. Alerts repeat at
most every 30 minutes; a quiet log means nothing is wrong.

```bash
install -m 755 deploy/healthcheck.sh /opt/sushichef/deploy/healthcheck.sh
ALERT_CHATS=246575332 HEALTH_TEST=1 /opt/sushichef/deploy/healthcheck.sh  # one test message
crontab -e   # */5 * * * * /opt/sushichef/deploy/healthcheck.sh >> /var/log/sushichef-health.log 2>&1
```

Close-of-day summary: `backend/scripts/daily-summary.ts` posts the day's revenue,
order count, split by mode and branch, the best-selling dish and any order left
un-completed, to `TELEGRAM_CHAT_IDS`. Revenue counts every order that was not
cancelled, whatever its status — an order placed at 21:29 is still money. Run it
by hand any time:

```bash
cd /opt/sushichef && docker compose -f docker-compose.yml -f deploy/docker-compose.vps.yml \
  run --rm -v /opt/sushichef/backend/scripts:/app/scripts:ro api npx tsx scripts/daily-summary.ts
# cron: 15 22 * * * (same command) >> /var/log/sushichef-summary.log 2>&1
```

## Nightly backup (add to the host's crontab)

```bash
docker compose exec -T db mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" sushichef \
  | gzip > /var/backups/sushichef-$(date +%F).sql.gz
# Panel-uploaded photos live on a volume, not in MySQL — back them up too.
docker compose exec -T api tar czf - -C /app/public/uploads . \
  > /var/backups/sushichef-uploads-$(date +%F).tar.gz
```

## Then the app

```bash
cd mobile-app
flutter build appbundle --release --dart-define=API_BASE=https://sushichef.kaknnea.com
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
