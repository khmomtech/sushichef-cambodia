#!/usr/bin/env bash
#
# One command for the on-device sign-in pass.
#
#   tool/device-pass.sh                     # pick the only connected device
#   tool/device-pass.sh <adb-serial>
#   tool/device-pass.sh --connect IP:PORT   # wireless debugging, after pairing
#
# It refuses to start until the three things that silently break a device run are
# true: a device is attached, the API answers, and port 4000 is reversed onto the
# phone. Each failure prints the command that fixes it, because "No route to
# host" and a black screen look identical from the other side of the desk.
set -euo pipefail

ADB_BIN="${ADB_BIN:-$HOME/Library/Android/sdk/platform-tools/adb}"
API="${API:-http://127.0.0.1:4000}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"

say() { printf '%s\n' "$*"; }
fail() { printf '✗ %s\n' "$*" >&2; exit 1; }

[ -x "$ADB_BIN" ] || fail "adb not found at $ADB_BIN — set ADB_BIN=..."

# Wireless debugging: pairing needs the one-time code from the phone (run
# `adb pair` yourself), then the CONNECT address from the same screen.
if [ "${1:-}" = "--connect" ]; then
  ADDRESS="${2:-}"
  [ -n "$ADDRESS" ] || fail 'usage: tool/device-pass.sh --connect <ip:port>'
  say "connecting to $ADDRESS"
  "$ADB_BIN" connect "$ADDRESS" || true
  for _ in $(seq 1 10); do
    if "$ADB_BIN" devices | awk 'NR>1 && $2=="device"' | grep -q .; then break; fi
    sleep 1
  done
fi

say '1/4 device'
# No `mapfile`: macOS ships bash 3.2.
DEVICES="$("$ADB_BIN" devices | awk 'NR>1 && $2=="device" {print $1}')"
if [ -z "$DEVICES" ]; then
  say '  no device attached. Wireless debugging:'
  say '    1. phone: Settings → Developer options → Wireless debugging → Pair device with pairing code'
  say '    2. '"$ADB_BIN"' pair <ip:port>   (the PAIRING port from that dialog, plus the 6-digit code)'
  say '    3. tool/device-pass.sh --connect <ip:port>   (the address on the Wireless debugging screen)'
  say '    USB instead: plug the cable in and accept the debugging prompt.'
  fail 'no adb device'
fi
DEVICE="$(printf '%s\n' "$DEVICES" | head -1)"
"$ADB_BIN" -s "$DEVICE" get-state >/dev/null 2>&1 || fail "device $DEVICE is not ready"
say "  using $DEVICE"

say '2/4 API'
HEALTH="$(curl -fsS --max-time 5 "$API/health" 2>/dev/null || true)"
[ -n "$HEALTH" ] || fail "no API at $API — start it with: cd backend && npm run dev"
say "  $HEALTH" | head -c 400; say ''
case "$HEALTH" in
  *'"telegram":true'*) say '  telegram sign-in: enabled' ;;
  *) say '  telegram sign-in: DISABLED — set TELEGRAM_BOT_TOKEN in backend/.env, then restart the API' ;;
esac

say '3/4 port'
"$ADB_BIN" -s "$DEVICE" reverse tcp:4000 tcp:4000 >/dev/null
say "  phone localhost:4000 → this Mac"

say '4/4 flutter run'
say ''
say '  Check on the phone, in this order:'
say '    1. Account tab → "Sign in" → the screen shows phone + Continue with Telegram'
say '    2. Tap Continue with Telegram → Telegram opens the Sushi Chef Ops chat'
say '    3. Press Start → the bot replies "✅ Signed in", the app signs in by itself'
say '    4. The name sheet appears (skippable), then the phone sheet ("Not now" is fine)'
say '    5. Account shows the Telegram name and "No phone number yet"; Orders and Rewards work'
say '    6. Kill the app and reopen → still signed in (secure storage)'
say ''
cd "$APP_DIR"
exec flutter run -d "$DEVICE" --dart-define=API_BASE=http://127.0.0.1:4000
