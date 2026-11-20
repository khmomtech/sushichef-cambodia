#!/usr/bin/env bash
#
# Project-local MySQL instance.
#
# The machine already runs its own MySQL on 3306 with a root password this
# project does not know. Rather than touch that server (or its credentials),
# this script runs a second, self-contained mysqld for Sushi Chef on **3307**
# with its data under `backend/.mysql/`. The two cannot collide: separate port,
# separate socket, separate data directory.
#
#   ./scripts/mysql-local.sh start     # init on first run, then start
#   ./scripts/mysql-local.sh stop
#   ./scripts/mysql-local.sh status
#   ./scripts/mysql-local.sh cli       # mysql shell as root, database selected
#
# Root has no password, but the server binds 127.0.0.1 only and the data
# directory lives inside this repo. The API does not use root — see
# `scripts/mysql-bootstrap.sh`, which creates the `sushichef` user.
#
set -euo pipefail

MYSQLD="${MYSQLD:-/opt/homebrew/bin/mysqld}"
MYSQL="${MYSQL:-/opt/homebrew/opt/mysql-client/bin/mysql}"
BASEDIR="${BASEDIR:-/opt/homebrew/opt/mysql}"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DATA_DIR="$ROOT_DIR/.mysql/data"
RUN_DIR="$ROOT_DIR/.mysql"
SOCKET="$RUN_DIR/mysqld.sock"
PID_FILE="$RUN_DIR/mysqld.pid"
LOG_FILE="$RUN_DIR/error.log"
PORT="${MYSQL_PORT:-3307}"
DB="${DB:-sushichef}"

is_running() {
  [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null
}

wait_until_up() {
  for _ in $(seq 1 40); do
    if "$MYSQL" -u root -h 127.0.0.1 -P "$PORT" -e 'select 1' >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.25
  done
  return 1
}

case "${1:-start}" in
  start)
    if is_running; then
      echo "already running on port $PORT (pid $(cat "$PID_FILE"))"
      exit 0
    fi
    if [ ! -d "$DATA_DIR" ]; then
      echo "initialising $DATA_DIR ..."
      mkdir -p "$DATA_DIR"
      "$MYSQLD" --initialize-insecure --datadir="$DATA_DIR" --basedir="$BASEDIR" \
        >/dev/null 2>&1
    fi
    echo "starting mysqld on 127.0.0.1:$PORT ..."
    "$MYSQLD" --datadir="$DATA_DIR" --basedir="$BASEDIR" --port="$PORT" \
      --bind-address=127.0.0.1 --socket="$SOCKET" --pid-file="$PID_FILE" \
      --log-error="$LOG_FILE" --mysqlx=OFF --daemonize
    if wait_until_up; then
      echo "up: mysql -u root -h 127.0.0.1 -P $PORT  (root has no password)"
    else
      echo "failed to come up; last lines of $LOG_FILE:"; tail -20 "$LOG_FILE"; exit 1
    fi
    ;;
  stop)
    if is_running; then
      "$MYSQL" -u root -h 127.0.0.1 -P "$PORT" -e 'shutdown' 2>/dev/null || \
        kill "$(cat "$PID_FILE")"
      echo "stopped"
    else
      echo "not running"
    fi
    ;;
  status)
    if is_running; then
      echo "running on 127.0.0.1:$PORT (pid $(cat "$PID_FILE")), data in $DATA_DIR"
      "$MYSQL" -u root -h 127.0.0.1 -P "$PORT" -e "select count(*) as tables_in_db from information_schema.tables where table_schema='$DB';" 2>/dev/null || true
    else
      echo "not running"
    fi
    ;;
  cli)
    exec "$MYSQL" -u root -h 127.0.0.1 -P "$PORT" "$DB"
    ;;
  *)
    echo "usage: $0 {start|stop|status|cli}" >&2
    exit 2
    ;;
esac
