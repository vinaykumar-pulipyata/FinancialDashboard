#!/bin/bash
# Records the dashboard's /api answers (GET only) from a COPY of the DEMO database, so the design prototypes can be rendered on real data.
# It never touches ./data, ./backups or ./logs: the copy, the app's working folder, its logs and backups all live in a temporary folder that is
# deleted at the end. The copy is started with --reset-password (on the copy only), so no password is needed. Binds 127.0.0.1:18080 only.
set -u
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
JAR="$ROOT/build/libs/FinancialDashboard-0.1.4.jar"
WORK="$(mktemp -d /tmp/wealthboard-record.XXXXXX)"
APP_PID=""
cleanup() { mkdir -p "$ROOT/tools/visual/out"; cp "$WORK/app.log" "$ROOT/tools/visual/out/record-app.log" 2>/dev/null; [ -n "$APP_PID" ] && kill "$APP_PID" 2>/dev/null; sleep 1; rm -rf "$WORK"; }
trap cleanup EXIT
[ -f "$JAR" ] || { echo "missing $JAR"; exit 1; }
[ -f "$ROOT/data/demo.mv.db" ] || { echo "missing the demo database"; exit 1; }
cp "$ROOT/data/demo.mv.db" "$WORK/demo.mv.db"
cd "$WORK" || exit 1
java -jar "$JAR" --spring.datasource.url="jdbc:h2:file:$WORK/demo" --app.backup.dir="$WORK/backups" --app.backup.automatic=false \
     --server.port=18080 --reset-password > "$WORK/app.log" 2>&1 &
APP_PID=$!
UP=0
for i in $(seq 1 150); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 2 http://127.0.0.1:18080/api/auth/status)
  [ "$CODE" = "200" ] && { UP=1; break; }
  kill -0 "$APP_PID" 2>/dev/null || { echo "the app stopped early (last curl code $CODE):"; tail -25 "$WORK/app.log"; exit 1; }
  sleep 1
done
[ "$UP" = "1" ] || { echo "the app did not answer within 150s (last curl code $CODE):"; tail -25 "$WORK/app.log"; exit 1; }
echo "app is up after ${i}s"
cd "$ROOT/tools/visual" && FINANCE_PASSWORD=unused node record-fixtures.mjs --confirm-demo --http --base http://127.0.0.1:18080
echo "recorder exit: $?"
