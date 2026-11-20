#!/usr/bin/env bash
# Smoke test for the admin API. Creates a throwaway category + item, exercises
# every method, and removes what it created. Run from backend/.
set -u
BASE="${BASE:-http://127.0.0.1:4000/api}"
TOKEN="$(grep '^ADMIN_TOKEN=' .env | head -1 | cut -d= -f2-)"
H=(-H "x-admin-token: $TOKEN")
# Only send a JSON content-type when there IS a body. Fastify rejects a bodyless
# DELETE that declares application/json before the route handler runs, which
# looked like a 400 from the API when it was really a bad request from here.
J=(-H 'content-type: application/json')

say() { printf '\n== %s\n' "$1"; }
code() { curl -s -o /tmp/adm.out -w '%{http_code}' "$@"; }

say "reject a wrong token"
printf 'status %s\n' "$(code "${H[@]/$TOKEN/wrong-token-value-here}" "$BASE/admin/categories")"

say "summary"
curl -s "${H[@]}" "$BASE/admin/summary"; echo

say "create category"
code "${H[@]}" "${J[@]}" -X POST "$BASE/admin/categories" -d '{"name":"Smoke Test","sortOrder":99}'
echo " -> $(cat /tmp/adm.out)"
CAT=$(python3 -c "import json;print(json.load(open('/tmp/adm.out'))['category']['id'])")

say "duplicate slug is refused"
printf 'status %s\n' "$(code "${H[@]}" "${J[@]}" -X POST "$BASE/admin/categories" -d '{"name":"Smoke Test"}')"

say "rename category"
code "${H[@]}" "${J[@]}" -X PATCH "$BASE/admin/categories/$CAT" -d '{"name":"Smoke Test Renamed"}'
echo " -> $(cat /tmp/adm.out)"

say "create item in it"
code "${H[@]}" "${J[@]}" -X POST "$BASE/admin/items" \
  -d "{\"name\":\"Smoke Roll\",\"description\":\"temp\",\"priceCents\":1234,\"categoryId\":\"$CAT\",\"pieces\":6}"
echo " -> $(cat /tmp/adm.out)"
ITEM=$(python3 -c "import json;print(json.load(open('/tmp/adm.out'))['item']['id'])")

say "item appears on the public menu (?category=smoke-test)"
curl -s "$BASE/menu?category=smoke-test" | python3 -c "import json,sys;d=json.load(sys.stdin);print([i['name'] for i in d['items']])"

say "hide the item (available=false) and re-check public menu"
code "${H[@]}" "${J[@]}" -X PATCH "$BASE/admin/items/$ITEM" -d '{"available":false}' >/dev/null
curl -s "$BASE/menu?category=smoke-test" | python3 -c "import json,sys;d=json.load(sys.stdin);print(len(d['items']),'items visible')"

say "delete a non-empty category is refused"
printf 'status %s\n' "$(code "${H[@]}" -X DELETE "$BASE/admin/categories/$CAT")"
echo " -> $(cat /tmp/adm.out)"

say "delete item, then the category"
printf 'item %s\n' "$(code "${H[@]}" -X DELETE "$BASE/admin/items/$ITEM")"
printf 'cat  %s\n' "$(code "${H[@]}" -X DELETE "$BASE/admin/categories/$CAT")"

say "invalid status transition is refused"
ORDER=$(curl -s "${H[@]}" "$BASE/admin/orders?limit=1" | python3 -c "import json,sys;o=json.load(sys.stdin)['orders'];print(o[0]['id'] if o else '')")
if [ -n "$ORDER" ]; then
  code "${H[@]}" "${J[@]}" -X POST "$BASE/admin/orders/$ORDER/status" -d '{"status":"NONSENSE"}'
  echo " -> $(cat /tmp/adm.out)"
else
  echo "no orders to test against"
fi

say "summary after cleanup"
curl -s "${H[@]}" "$BASE/admin/summary"; echo
