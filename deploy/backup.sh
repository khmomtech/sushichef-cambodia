#!/usr/bin/env bash
# Nightly backup for the sushichef stack on 194.163.135.185.
#
#   install -m 755 deploy/backup.sh /opt/sushichef/deploy/backup.sh
#   crontab -e   →   15 3 * * * /opt/sushichef/deploy/backup.sh >> /var/log/sushichef-backup.log 2>&1
#
# Dumps MySQL and the panel-uploaded photos (they live on a docker volume, not
# in the database), then drops anything older than 30 days. A dump that is not
# verified is not a backup: the script re-reads the gzip before keeping it.
set -euo pipefail

cd "$(dirname "$0")/.."
set -a
# shellcheck disable=SC1091
. ./.env
set +a

OUT=/var/backups/sushichef
STAMP="$(date +%F)"
mkdir -p "$OUT"

docker exec -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" sushichef-db-1 \
  mysqldump -uroot --single-transaction --routines --no-tablespaces sushichef \
  | gzip > "$OUT/db-$STAMP.sql.gz"

docker run --rm \
  -v sushichef_uploads:/u:ro \
  -v "$OUT":/b \
  alpine sh -c "tar czf /b/uploads-$STAMP.tar.gz -C /u ."

gzip -t "$OUT/db-$STAMP.sql.gz"

find "$OUT" -type f -mtime +30 -delete
echo "$(date -Is) backed up db + uploads to $OUT (db-$STAMP.sql.gz, uploads-$STAMP.tar.gz)"
