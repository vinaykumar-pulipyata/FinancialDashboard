#!/bin/bash
# ONE COMMAND, in an ordinary terminal (not inside Claude Code): renders the Hybrid look on the REAL demo-database data.
#   1. copies the demo database to a temporary folder and starts the app on that COPY (port 18080, no password, nothing in ./data, ./backups
#      or ./logs is touched; stop the demo app first if it is running so the copy is clean),
#   2. records the answers of the first screen's /api calls (GET only), then stops the app and deletes the copy,
#   3. renders the current look and the Hybrid look at 768, 1024 and 1440 px, dark and light, from the real pages and that recording.
# Result: out/p1-0-hybrid/index.html and the sheet-*.png pictures next to it.
set -e
cd "$(dirname "$0")"
./one-off/record-from-demo-copy.sh
node prototype.mjs --source app --label p1-0-hybrid --variants current,hybrid --themes dark,light --viewports 768x1024,1024x768,1440x900
echo
echo "Open: $(pwd)/out/p1-0-hybrid/index.html"
