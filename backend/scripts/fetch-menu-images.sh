#!/bin/bash
# Downloads the real product photos for the seeded menu.
#
# The live CDN (sushichefcambodia.com) is firewalled from this network, so the
# images come from the Wayback Machine's raw ("id_") endpoint. The exact capture
# timestamp is resolved per asset through the availability API — a year prefix is
# not enough, because an asset is often captured in only one year.
#
# Usage: ./fetch-menu-images.sh [tsv] [outdir]
set -u

TSV="${1:-$(dirname "$0")/menu-images.tsv}"
OUT="${2:-$(dirname "$0")/../public/menu}"
HOST="sushichefcambodia.com/upload/products"

mkdir -p "$OUT"

fetch_one() {
  # $1 = numeric asset id, $2 = destination path
  local id="$1" dest="$2"
  local encoded ts url http
  encoded=$(printf '%s' "$id" | sed 's/+/%2B/')

  ts=$(curl -s --max-time 25 "http://archive.org/wayback/available?url=${HOST}/${encoded}" \
    | sed -n 's/.*"timestamp": *"\([0-9]\{14\}\)".*/\1/p')

  if [ -z "$ts" ]; then
    return 1
  fi

  url="https://web.archive.org/web/${ts}id_/http://${HOST}/${id}"
  http=$(curl -sL --max-time 60 -o "$dest.tmp" -w '%{http_code}' "$url")
  if [ "$http" = "200" ] && file -b "$dest.tmp" | grep -q 'image data'; then
    mv "$dest.tmp" "$dest"
    return 0
  fi
  rm -f "$dest.tmp"
  return 1
}

ok=0
miss=0
while IFS=$'\t' read -r code id; do
  [ -z "${code:-}" ] && continue
  slug=$(printf '%s' "$code" | tr '[:upper:]' '[:lower:]')
  target="$OUT/$slug.png"

  if [ -s "$target" ] && file -b "$target" | grep -q 'image data'; then
    ok=$((ok + 1))
    continue
  fi

  if fetch_one "$id" "$target"; then
    ok=$((ok + 1))
  else
    miss=$((miss + 1))
    echo "MISS $code"
  fi
done < "$TSV"

echo "images: ok=$ok missing=$miss -> $OUT"
