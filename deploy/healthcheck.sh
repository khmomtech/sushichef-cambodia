#!/usr/bin/env bash
# Uptime watch for the Sushi Chef API.
#
#   install -m 755 deploy/healthcheck.sh /opt/sushichef/deploy/healthcheck.sh
#   crontab -e   →   */5 * * * * /opt/sushichef/deploy/healthcheck.sh >> /var/log/sushichef-health.log 2>&1
#
# Checks the public /health from outside (through nginx and TLS, which is what a
# customer hits), and messages the staff chats when the answer is wrong or the
# request fails. It stays quiet while things are fine.
#
# It only tells you again every ALERT_EVERY seconds, so a long outage does not
# fill the group; it always announces the recovery.
#
#   HEALTH_TEST=1 ./healthcheck.sh      send a test message and exit
#   ALERT_CHATS="246575332" ...         send to one chat instead of all
set -uo pipefail

cd "$(dirname "$0")/.."
set -a
# shellcheck disable=SC1091
. ./backend/.env.production
set +a

URL="${HEALTH_URL:-https://sushichef.kaknnea.com/health}"
STATE=/var/lib/sushichef-health.state
ALERT_EVERY="${ALERT_EVERY:-1800}"
TOKEN="${TELEGRAM_BOT_TOKEN:-}"
CHATS="${ALERT_CHATS:-${TELEGRAM_CHAT_IDS:-}}"

if [ -z "$TOKEN" ] || [ -z "$CHATS" ]; then
  echo "$(date -Is) not configured: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_IDS missing"
  exit 0
fi

say() {
  local text="$1"
  local first=1
  for chat in ${CHATS//,/ }; do
    curl -s -o /dev/null -m 10 \
      "https://api.telegram.org/bot${TOKEN}/sendMessage" \
      -d "chat_id=${chat}" \
      --data-urlencode "text=${text}" \
      -d "disable_web_page_preview=true"
    first=0
  done
  return 0
}

if [ "${HEALTH_TEST:-0}" = "1" ]; then
  say "🟢 Monitor test — Sushi Chef Cambodia. This is the message you will get if the ordering site ever stops answering. No action needed."
  echo "$(date -Is) test message sent to ${CHATS}"
  exit 0
fi

body=$(curl -s -m 10 -w '\n%{http_code}' "$URL" 2>/dev/null)
code=$(printf '%s' "$body" | tail -1)
payload=$(printf '%s' "$body" | sed '$d')

problem=""
if [ "$code" != "200" ]; then
  problem="HTTP ${code:-no answer}"
elif ! printf '%s' "$payload" | grep -q '"ok":true'; then
  problem="health body is not ok"
elif printf '%s' "$payload" | grep -q '"demoAdvance":true'; then
  problem="demoAdvance is ON in production"
elif printf '%s' "$payload" | grep -q '"topUp":true'; then
  problem="wallet top-up is ON in production"
fi

now=$(date +%s)
prev_state=$(cat "$STATE" 2>/dev/null | cut -d' ' -f1 || echo "")
prev_at=$(cat "$STATE" 2>/dev/null | cut -d' ' -f2 || echo 0)

if [ -n "$problem" ]; then
  if [ "$prev_state" != "down" ] || [ $((now - prev_at)) -gt "$ALERT_EVERY" ]; then
    say "🔴 Sushi Chef ordering site is down: ${problem}.
Customers cannot order from the website or the app.
${URL}"
    echo "down $now" > "$STATE"
    echo "$(date -Is) ALERT ${problem}"
  else
    echo "$(date -Is) still down (${problem}), alert suppressed"
  fi
  exit 0
fi

if [ "$prev_state" = "down" ]; then
  say "🟢 Sushi Chef ordering site is back up. Ordering works again."
  echo "$(date -Is) recovered"
fi
echo "up $now" > "$STATE"
