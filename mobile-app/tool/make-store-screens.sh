#!/usr/bin/env bash
# Build the Play Store screenshot set from the device captures.
#
# The device is 720x1600 (1:2.22). Play rejects any screenshot whose long side is
# more than twice the short side, so each capture is centred on a 1080x1920 (9:16)
# brand canvas instead of being uploaded raw. ffmpeg comes from the API's
# devDependency (ffmpeg-static), so nothing extra needs installing.
#
#   ./tool/make-store-screens.sh
#
# Output: docs/screens/play/<capture>-1080x1920.png

set -euo pipefail
cd "$(dirname "$0")/.."

FF="../backend/node_modules/ffmpeg-static/ffmpeg"
[ -x "$FF" ] || { echo "ffmpeg not found at $FF — run 'npm install' in backend/ first"; exit 1; }

mkdir -p docs/screens/play
count=0
for src in docs/screens/0*.png; do
  name=$(basename "$src" .png)
  "$FF" -y -loglevel error \
    -f lavfi -i "color=c=0x7A1FA2:s=1080x1920" \
    -i "$src" \
    -filter_complex "[1:v]scale=810:1800:flags=lanczos[img];[0:v][img]overlay=(W-w)/2:(H-h)/2:format=auto" \
    -frames:v 1 "docs/screens/play/${name}-1080x1920.png"
  count=$((count + 1))
done

echo "wrote $count screenshots to docs/screens/play/"
