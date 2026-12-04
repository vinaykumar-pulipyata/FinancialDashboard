#!/bin/sh
# Tests scripts/install.sh without the internet: a fake "release" (a small script standing in for the executable, plus its checksum) in a
# temporary folder, a temporary home folder, and the installer pointed at them. Checks the install, an upgrade over an older Java-style
# install (its data must survive), a wrong checksum (nothing may be installed) and the uninstall.
#   sh scripts/test-install.sh
set -u
cd "$(dirname "$0")/.."
SCRIPT="$(pwd)/scripts/install.sh"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
fails=0
ok() { echo "PASS  $1"; }
bad() { echo "FAIL  $1"; fails=$((fails+1)); }
check() { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1 (expected '$2', got '$3')"; fi; }

# which file this system downloads: the last part of the address the dry run prints
asset="$(HOME="$TMP/h0" sh "$SCRIPT" --dry-run | sed -n 's/^Download: *.*\/\(financial-dashboard-[a-z0-9.-]*\)$/\1/p')"
case "$asset" in financial-dashboard-linux-x64|financial-dashboard-linux-arm64|financial-dashboard-macos-arm64) ok "this system picks $asset" ;; *) bad "unexpected file for this system: '$asset'"; exit 1 ;; esac

REL="$TMP/release"; mkdir -p "$REL"
printf '#!/bin/sh\necho "fake app in $(pwd) with: $*"\n' > "$REL/$asset"
if command -v sha256sum >/dev/null 2>&1; then ( cd "$REL" && sha256sum "$asset" > "$asset.sha256" ); else ( cd "$REL" && shasum -a 256 "$asset" > "$asset.sha256" ); fi
echo icon > "$REL/Icon.icns"
export FINANCIAL_DASHBOARD_BASE_URL="file://$REL"

# an older Java-style install with data in it
H="$TMP/home"; D="$H/.financial-dashboard"
mkdir -p "$H/Desktop" "$D/data"; echo jar > "$D/app.jar"; echo "my data" > "$D/data/financialdb.mv.db"
printf '#!/bin/sh\nexec java -jar app.jar\n' > "$D/financial-dashboard"

HOME="$H" sh "$SCRIPT" >/dev/null 2>&1; check "the installer succeeds" 0 $?
[ -x "$D/financial-dashboard-app" ] && ok "the executable is installed" || bad "the executable is missing"
[ -x "$D/financial-dashboard" ] && grep -q financial-dashboard-app "$D/financial-dashboard" && ok "the launcher runs it" || bad "the launcher is wrong"
[ -L "$H/.local/bin/financial-dashboard" ] && ok "the command is linked" || bad "the command link is missing"
check "the old launcher is kept" "yes" "$([ -f "$D/financial-dashboard.previous" ] && echo yes)"
check "the old data is untouched" "my data" "$(cat "$D/data/financialdb.mv.db")"
check "the old jar is untouched" "jar" "$(cat "$D/app.jar")"
out="$(HOME="$H" "$H/.local/bin/financial-dashboard" --server.port=1 2>&1 | head -1)"
case "$out" in "fake app in $D with: --server.port=1") ok "the command starts the app from its own folder with the options" ;; *) bad "the command printed: $out" ;; esac

# the Desktop shortcut: a small app on macOS (with the icon), nothing elsewhere
APP="$H/Desktop/Financial Dashboard.app"
if [ "$(uname -s)" = Darwin ]; then
    [ -x "$APP/Contents/MacOS/FinancialDashboard" ] && grep -q "$D/financial-dashboard" "$APP/Contents/MacOS/FinancialDashboard" && ok "the Desktop app starts the launcher" || bad "the Desktop app is missing or wrong"
    [ -f "$APP/Contents/Info.plist" ] && grep -q CFBundleIconFile "$APP/Contents/Info.plist" && ok "the Desktop app has an Info.plist with an icon" || bad "the Info.plist is missing"
    check "the icon was fetched" "icon" "$(cat "$APP/Contents/Resources/Icon.icns" 2>/dev/null)"
else
    [ ! -e "$APP" ] && ok "no Desktop app on this system (macOS only)" || bad "a Desktop app was made on a non-macOS system"
fi
FINANCIAL_DASHBOARD_NO_SHORTCUT=1 HOME="$TMP/hn" sh "$SCRIPT" >/dev/null 2>&1; mkdir -p "$TMP/hn/Desktop"
FINANCIAL_DASHBOARD_NO_SHORTCUT=1 HOME="$TMP/hn" sh "$SCRIPT" >/dev/null 2>&1
[ ! -e "$TMP/hn/Desktop/Financial Dashboard.app" ] && ok "FINANCIAL_DASHBOARD_NO_SHORTCUT=1 makes no shortcut" || bad "a shortcut was made although it was switched off"

HOME="$H" sh "$SCRIPT" >/dev/null 2>&1; check "installing again (an upgrade) succeeds" 0 $?
check "the data survives an upgrade" "my data" "$(cat "$D/data/financialdb.mv.db")"

# the PATH hint names the file the user's shell really reads
for spec in "/bin/zsh:~/.zshrc" "/bin/bash:~/.bash" "/usr/bin/fish:~/.profile"; do
    sh_path="${spec%%:*}"; want="${spec#*:}"
    hint="$(SHELL="$sh_path" HOME="$TMP/hp-$(basename "$sh_path")" sh "$SCRIPT" 2>&1 | grep ">> " )"
    case "$hint" in *"$want"*) ok "the PATH hint for $(basename "$sh_path") names $want" ;; *) bad "the PATH hint for $(basename "$sh_path") was: $hint" ;; esac
done

# a wrong checksum: nothing may be installed
echo "deadbeef  x" > "$REL/$asset.sha256"
HOME="$TMP/h2" sh "$SCRIPT" >/dev/null 2>&1; rc=$?
[ $rc -ne 0 ] && ok "a wrong checksum is refused" || bad "a wrong checksum was accepted"
[ ! -e "$TMP/h2/.financial-dashboard/financial-dashboard-app" ] && ok "and nothing was installed" || bad "something was installed"

HOME="$H" sh "$SCRIPT" --uninstall >/dev/null 2>&1
[ ! -e "$D/financial-dashboard-app" ] && [ ! -e "$H/.local/bin/financial-dashboard" ] && ok "uninstall removes the program and the command" || bad "uninstall left files"
check "uninstall keeps the data" "my data" "$(cat "$D/data/financialdb.mv.db")"
[ ! -e "$APP" ] && ok "uninstall removes the Desktop shortcut" || bad "uninstall left the Desktop shortcut"


# ---- uninstall --purge: asks first, refuses without a terminal, deletes only the data
HOME="$H" sh "$SCRIPT" >/dev/null 2>&1            # install again (the data is still there)
mkdir -p "$D/backups" "$D/logs"; echo b > "$D/backups/b.zip"; echo l > "$D/logs/l.log"
HOME="$H" sh "$SCRIPT" --purge >/dev/null 2>&1; rc=$?
[ $rc -ne 0 ] && ok "--purge without --uninstall is refused" || bad "--purge alone was accepted"
HOME="$H" sh "$SCRIPT" --uninstall --purge --dry-run >/dev/null 2>&1
check "a dry-run purge deletes nothing" "my data" "$(cat "$D/data/financialdb.mv.db" 2>/dev/null)"
HOME="$H" FINANCIAL_DASHBOARD_NO_TTY=1 sh "$SCRIPT" --uninstall --purge </dev/null >/dev/null 2>&1; rc=$?     # pretend there is no terminal to ask on
[ $rc -ne 0 ] && [ $rc -ne 127 ] && ok "a purge with no terminal and no --yes is refused (exit $rc)" || bad "the purge without a terminal did not fail properly (exit $rc)"
if [ "$(cat "$D/data/financialdb.mv.db" 2>/dev/null)" = "my data" ]; then ok "and the data is still there"; else bad "the data was deleted without asking"; fi
HOME="$H" sh "$SCRIPT" --uninstall --purge --yes >/dev/null 2>&1
[ ! -e "$D/data" ] && [ ! -e "$D/backups" ] && [ ! -e "$D/logs" ] && ok "--purge --yes deletes data, backups and logs" || bad "data is still there after --purge --yes"
[ ! -e "$D/financial-dashboard-app" ] && ok "and the program is gone too" || bad "the program is still there"
[ -f "$D/app.jar" ] && ok "an older install's app.jar is not touched" || bad "app.jar was deleted"

echo; [ $fails -eq 0 ] && echo "ALL CHECKS PASSED" || echo "$fails CHECK(S) FAILED"
exit $fails
