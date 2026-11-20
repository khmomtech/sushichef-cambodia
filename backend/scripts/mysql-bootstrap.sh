#!/usr/bin/env bash
#
# One-time MySQL bootstrap for the Sushi Chef API.
#
# Creates the database and the application user, then points backend/.env at
# it. Run it yourself from `backend/` — it asks for your MySQL root password at
# the prompt. The password is read by the mysql client only: it is never echoed,
# never stored, and never passed on a command line.
#
#   ./scripts/mysql-bootstrap.sh
#
# Optional overrides:
#   DB=sushichef_alt DBUSER=sushichef_app ./scripts/mysql-bootstrap.sh
#
# Targeting a different server (e.g. the project-local instance started by
# `./scripts/mysql-local.sh start`, which has no root password):
#   ROOT_NO_PASSWORD=1 MYSQL_PORT=3307 ./scripts/mysql-bootstrap.sh
#
set -euo pipefail

MYSQL_BIN="${MYSQL_BIN:-/opt/homebrew/opt/mysql-client/bin/mysql}"
[ -x "$MYSQL_BIN" ] || MYSQL_BIN="$(command -v mysql || true)"
[ -n "$MYSQL_BIN" ] || { echo "mysql client not found; set MYSQL_BIN"; exit 1; }

DB="${DB:-sushichef}"
DBUSER="${DBUSER:-sushichef}"
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
ROOT_USER="${ROOT_USER:-root}"
ROOT_NO_PASSWORD="${ROOT_NO_PASSWORD:-0}"
# Generate once and keep it: re-running with a fresh password is fine, but an
# existing .env password is reused so the API does not break on a second run.
DBPASS="${DBPASS:-}"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"

if [ -z "$DBPASS" ] && [ -f "$ENV_FILE" ]; then
  DBPASS="$(sed -n 's|^DATABASE_URL="mysql://[^:]*:\([^@]*\)@.*|\1|p' "$ENV_FILE" | head -1)"
fi
[ -n "$DBPASS" ] || DBPASS="$(openssl rand -hex 16)"
SQL_FILE="$(mktemp)"
trap 'rm -f "$SQL_FILE"' EXIT
chmod 600 "$SQL_FILE"

cat >"$SQL_FILE" <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB\`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DBUSER'@'localhost' IDENTIFIED BY '$DBPASS';
ALTER USER '$DBUSER'@'localhost' IDENTIFIED BY '$DBPASS';
GRANT ALL PRIVILEGES ON \`$DB\`.* TO '$DBUSER'@'localhost';
FLUSH PRIVILEGES;
SQL

echo "Creating database '$DB' and user '$DBUSER' on $MYSQL_HOST:$MYSQL_PORT..."
if [ "$ROOT_NO_PASSWORD" = "1" ]; then
  "$MYSQL_BIN" -u "$ROOT_USER" -h "$MYSQL_HOST" -P "$MYSQL_PORT" \
    --default-character-set=utf8mb4 <"$SQL_FILE"
else
  "$MYSQL_BIN" -u "$ROOT_USER" -h "$MYSQL_HOST" -P "$MYSQL_PORT" -p \
    --default-character-set=utf8mb4 <"$SQL_FILE"
fi

URL="mysql://$DBUSER:$DBPASS@$MYSQL_HOST:$MYSQL_PORT/$DB"

# Rewrite DATABASE_URL in place, keeping every other line untouched.
if grep -q '^DATABASE_URL=' "$ENV_FILE" 2>/dev/null; then
  tmp="$(mktemp)"
  sed "s|^DATABASE_URL=.*|DATABASE_URL=\"$URL\"|" "$ENV_FILE" >"$tmp"
  mv "$tmp" "$ENV_FILE"
else
  printf 'DATABASE_URL="%s"\n' "$URL" >>"$ENV_FILE"
fi
chmod 600 "$ENV_FILE"

# Prove the new user can actually connect before anyone debugs the API.
if "$MYSQL_BIN" -u "$DBUSER" -p"$DBPASS" -h "$MYSQL_HOST" -P "$MYSQL_PORT" "$DB" \
  -e 'select 1' >/dev/null 2>&1; then
  echo "OK  .env now points at mysql://$DBUSER:***@$MYSQL_HOST:$MYSQL_PORT/$DB"
  echo "Next: npm run db:migrate   (creates the tables)"
else
  echo "!   .env written, but the new user could not connect. Check the server is up:"
  echo "    mysql -u "$ROOT_USER" -h "$MYSQL_HOST" -P "$MYSQL_PORT" -e 'select version()'"
  exit 1
fi
