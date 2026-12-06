#!/usr/bin/env bash
# One-shot API deploy, meant to be run ON the server from the repo root.
#
#   ./scripts/deploy-api.sh
#
# Idempotent: it creates the secrets file once, then only brings the stack up and
# applies the schema. Refuses to continue if the environment looks like a dev box
# or if a required secret is missing — the API would refuse to boot anyway, but
# failing here gives a readable reason.

set -euo pipefail
cd "$(dirname "$0")/.."

red()  { printf '\033[31m%s\033[0m\n' "$*"; }
ok()   { printf '\033[32m%s\033[0m\n' "$*"; }
note() { printf '\033[36m%s\033[0m\n' "$*"; }

command -v docker >/dev/null || { red "docker is not installed"; exit 1; }
docker compose version >/dev/null 2>&1 || { red "docker compose v2 is required"; exit 1; }

# --- 1. installer secrets (never overwritten once created) --------------------
if [ ! -f .env ]; then
  note "Creating .env with generated MySQL passwords and API_DOMAIN"
  API_DOMAIN="${API_DOMAIN:-api.kaknnea.com}"
  printf 'MYSQL_PASSWORD=%s\nMYSQL_ROOT_PASSWORD=%s\nAPI_DOMAIN=%s\n' \
    "$(openssl rand -hex 16)" "$(openssl rand -hex 16)" "$API_DOMAIN" > .env
  chmod 600 .env
fi

# --- 2. API environment -------------------------------------------------------
if [ ! -f backend/.env.production ]; then
  note "Creating backend/.env.production from the template — fill in JWT_SECRET first"
  cp backend/.env.production.example backend/.env.production
  chmod 600 backend/.env.production
  red "Edit backend/.env.production (JWT_SECRET, ADMIN_TOKEN, CORS_ORIGINS, TELEGRAM_*) and re-run."
  exit 1
fi

if ! grep -q '^JWT_SECRET=.\{16,\}' backend/.env.production; then
  red "backend/.env.production has no JWT_SECRET — the API will refuse to start."
  red "Generate one with: openssl rand -hex 32"
  exit 1
fi

# A dev flag on a public host hands out OTP codes and free wallet credit.
if grep -Eq '^(OTP_DEV_MODE|DEMO_ADVANCE|WALLET_TOPUP_DEMO|ORDERS_IGNORE_HOURS)=1' backend/.env.production; then
  red "backend/.env.production enables a demo flag (OTP_DEV_MODE / DEMO_ADVANCE /"
  red "WALLET_TOPUP_DEMO / ORDERS_IGNORE_HOURS). Remove it before deploying."
  exit 1
fi

# --- 3. bring it up -----------------------------------------------------------
note "Building and starting db, api, web"
docker compose up -d --build db api web

note "Waiting for the API container to report healthy"
for i in $(seq 1 30); do
  state=$(docker compose ps --format '{{.Service}} {{.State}} {{.Health}}' 2>/dev/null | awk '$1=="api"{print $2" "$3}')
  case "$state" in
    "running healthy") break ;;
  esac
  [ "$i" = "30" ] && { red "API did not become healthy: $(docker compose logs --tail 40 api)"; exit 1; }
  sleep 3
done

# --- 4. schema + menu data (idempotent) --------------------------------------
note "Applying the schema"
docker compose run --rm api npx prisma migrate deploy

note "Seeding (upserts — safe to repeat)"
docker compose run --rm api npx tsx prisma/seed.ts

# --- 5. prove it --------------------------------------------------------------
domain=$(grep '^API_DOMAIN=' .env | cut -d= -f2-)
note "Checking https://$domain/health"
for i in $(seq 1 20); do
  if curl -sf --max-time 10 "https://$domain/health" >/tmp/sushichef-health.json 2>/dev/null; then
    ok "Healthy:"
    cat /tmp/sushichef-health.json
    echo
    ok "API is live at https://$domain"
    ok "Build the app with: --dart-define=API_BASE=https://$domain"
    exit 0
  fi
  sleep 6
done

red "TLS/health check failed. Is the DNS A record for $domain pointing at this host,"
red "and are ports 80/443 open? Caddy logs:"
docker compose logs --tail 30 web
exit 1
