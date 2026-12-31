#!/usr/bin/env bash
# Starts an empty server in Docker from this repo (needs Docker and the Supabase CLI) and asks it what's missing.
set -euo pipefail

node scripts/words.mjs
# Its own settings and no keys at all, as a new copy has before the owner types them in.
echo "SALT_COPY=test" > supabase/functions/.env
supabase start -x studio,imgproxy,logflare,vector,realtime,mailpit,postgres-meta > /tmp/start.log 2>&1 \
  || { tail -60 /tmp/start.log | grep -viE "key|secret|jwt"; exit 1; }
echo "All migrations and settings went on."
API=$(supabase status -o json 2>/dev/null | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>console.log(JSON.parse(s.slice(s.indexOf("{"))).API_URL))')
DB=$(docker ps --format '{{.Names}}' | grep '^supabase_db_')
q() { docker exec "$DB" psql -U postgres -v ON_ERROR_STOP=1 -Atc "$1"; }

failed=0
is() { # what, wanted, seen
  if [ "$2" = "$3" ]; then echo "✓ $1"; else echo "✗ $1: $3, not $2"; failed=1; fi
}
is "Payments start closed" closed "$(q "select state from private.payments")"
is "No job has an address written in it" 0 "$(q "select count(*) from cron.job where command like '%supabase.co%'")"
is "It calls nobody before it knows where it is" "" "$(q "select private.call('money')")"
is "Tables without access rules" 0 "$(q "select count(*) from pg_class c where relkind = 'r' and not relrowsecurity and relnamespace in ('public'::regnamespace, 'private'::regnamespace)")"

# Every function in the repo starts: whatever it answers, it isn't "not found" or a crash.
for f in supabase/functions/*/index.ts; do
  name=$(basename "$(dirname "$f")")
  code=000
  for _ in 1 2 3; do
    code=$(curl -s -m 60 -o /tmp/answer -w '%{http_code}' -X POST -H 'content-type: application/json' -d '{}' "$API/functions/v1/$name" || true)
    case "$code" in 000|502|503) grep -q "Payments are off" /tmp/answer && break; sleep 3;; *) break;; esac
  done
  # `review` is shut without its settings, and says so this way.
  grep -q '"Not here"' /tmp/answer && code=shut
  if [ "$code" = shut ]; then echo "✓ $name is shut"; continue; fi
  if [ "$code" = 000 ] || [ "$code" = 404 ] || { [ "$code" -ge 500 ] && ! grep -q '"error"' /tmp/answer; }; then
    echo "✗ $name: $code $(head -c 200 /tmp/answer)"; failed=1
  else
    echo "✓ $name answers $code"
  fi
done

echo
echo "What a new copy still needs (private.not_ready):"
q "select '- ' || what from private.not_ready()"
exit $failed
