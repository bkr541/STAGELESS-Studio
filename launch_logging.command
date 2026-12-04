#!/bin/bash
# STAGELESS launcher for analysing the Rekordbox / STAGELESS Link integration.
#
# Starts STAGELESS exactly like launch.command, and from that moment records everything needed to check the integration afterwards:
#   1. the STAGELESS Link test log, in raw mode: every reading of the live deck reader (link-log/raw-telemetry.jsonl) and the values
#      parsed from it (link-log/parsed-deck-state.jsonl);
#   2. comprehensive Accessibility discovery: every element, attribute, notification and hit test Rekordbox exposes (accessibility/);
#   3. a screenshot of the whole screen once a second, timestamped, to pair with the readings (shots/);
#   4. the app's main log from this run, and a short session note (versions, start time).
# Everything is written to  artifacts/link-test/<start time>/  (artifacts/ is git-ignored; nothing is uploaded). When STAGELESS quits, the
# discovery report is built there (summary.md, browser/, diagnostics/).
#
# Usage:   ./launch_logging.command                  all of the above
#          ./launch_logging.command --no-shots       without the screenshots
#          ./launch_logging.command --no-discovery   without the Accessibility discovery
#          ./launch_logging.command --check          prepare, take two screenshots, report, and exit without starting STAGELESS
#
# The screenshots capture your whole screen, and discovery captures all text Rekordbox shows (track names, paths, comments): close anything
# private first. macOS asks once for Screen Recording permission for Terminal, and STAGELESS asks for Accessibility permission the first
# time Integration is on. The display is kept awake during the run; do not lock the screen (nothing can be read while it is locked). Integration must be on (Settings -> STAGELESS Link -> Integration). Screenshots are about 1 MB each (5 minutes
# is about 300 MB); discovery data can be several hundred MB more and stops at 3 GB.
set -uo pipefail

# The report at the end needs Node; find it the way launch.command does (a double-clicked file does not load the shell profile).
export PATH="/opt/homebrew/opt/node@22/bin:/usr/local/opt/node@22/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ -s "$HOME/.nvm/nvm.sh" ]]; then source "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true; nvm use --silent >/dev/null 2>&1 || true; fi

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

SHOTS=1; CHECK=0; DISCOVERY=1
for arg in "$@"; do
  case "$arg" in
    --no-shots) SHOTS=0 ;;
    --check) CHECK=1 ;;
    --no-discovery) DISCOVERY=0 ;;
    *) echo "Unknown option: $arg (use --no-shots, --no-discovery or --check)"; exit 2 ;;
  esac
done

START_EPOCH="$(date +%s)"
STAMP="$(date -r "$START_EPOCH" +%Y-%m-%d_%H-%M-%S)"
OUT="$DIR/artifacts/link-test/$STAMP"
mkdir -p "$OUT/shots"
MARK="$OUT/.start-marker"; : > "$MARK"
# The app's main log is followed live into the run folder. (Copying it afterwards by line number lost it: the app rotates main.log when it
# grows, so the lines of this run were no longer where they started.) `tail -F` keeps following across a rotation.
MAIN_LOG="${LINK_MAIN_LOG:-$DIR/logs/main.log}"
tail -n 0 -F "$MAIN_LOG" > "$OUT/main.log" 2>/dev/null &
TAIL_PID=$!

REKORDBOX_APP="$(mdfind "kMDItemCFBundleIdentifier == 'com.pioneerdj.rekordboxdj'" 2>/dev/null | head -1)"
REKORDBOX_VERSION="unknown"
[[ -n "$REKORDBOX_APP" ]] && REKORDBOX_VERSION="$(defaults read "$REKORDBOX_APP/Contents/Info" CFBundleShortVersionString 2>/dev/null || echo unknown)"
{
  echo "start_epoch=$START_EPOCH"
  echo "start_local=$(date -r "$START_EPOCH" '+%Y-%m-%d %H:%M:%S %z')"
  echo "macos=$(sw_vers -productVersion 2>/dev/null)"
  echo "rekordbox_app=${REKORDBOX_APP:-not found}"
  echo "rekordbox_version=$REKORDBOX_VERSION"
  echo "git_commit=$(git rev-parse --short HEAD 2>/dev/null)"
  echo "git_dirty_files=$(git status --short 2>/dev/null | wc -l | tr -d ' ')"
  echo "link_log_mode=raw"
  echo "screenshots=$SHOTS (1 per second, shots/shot-<epoch seconds>.jpg)"
  echo "discovery=$DISCOVERY"
} > "$OUT/session.txt"

SHOT_PID=""
shot_loop() {
  while true; do
    screencapture -x -t jpg "$OUT/shots/shot-$(date +%s).jpg" 2>/dev/null
    sleep 1
  done
}

collect() {
  [[ -n "$SHOT_PID" ]] && kill "$SHOT_PID" 2>/dev/null
  SHOT_PID=""
  echo "end_epoch=$(date +%s)" >> "$OUT/session.txt"
  # The app writes its test log under its own data folder; gather the files this run created.
  mkdir -p "$OUT/link-log"
  find "$HOME/Library/Application Support" -path '*stageless-link-logs/*.jsonl' -newer "$MARK" -exec cp {} "$OUT/link-log/" \; 2>/dev/null
  if (( DISCOVERY )) && (( ! CHECK )); then
    sleep 5 # the discovery reader finishes its last record
    echo "Building the discovery report..."
    node scripts/rekordbox-discovery-report.mjs "$OUT" || echo "The report failed; the raw capture is intact. Re-run: node scripts/rekordbox-discovery-report.mjs \"$OUT\""
  fi
  sleep 1 # let the last lines written on quit reach the copy
  [[ -n "$TAIL_PID" ]] && kill "$TAIL_PID" 2>/dev/null
  TAIL_PID=""
  echo
  echo "Collected in: $OUT"
  echo "  link-log/   $(ls "$OUT/link-log" 2>/dev/null | wc -l | tr -d ' ') file(s)   shots/   $(ls "$OUT/shots" 2>/dev/null | wc -l | tr -d ' ') screenshot(s)   main.log   $(wc -l < "$OUT/main.log" | tr -d ' ') line(s)   session.txt"
}
trap collect EXIT
trap 'exit 130' INT TERM

echo "STAGELESS Link logging run: $STAMP"
echo "  collecting into $OUT"
echo "  Rekordbox $REKORDBOX_VERSION"

if (( SHOTS )); then
  shot_loop &
  SHOT_PID=$!
  echo "  screenshots: once a second (stop by quitting STAGELESS, or Ctrl-C here)"
fi

if (( CHECK )); then
  sleep 2.5
  echo "Check only: not starting STAGELESS."
  exit 0
fi

# A locked or sleeping screen hides every window from Accessibility, so keep the display awake while this run lasts.
caffeinate -d -i -w $$ &

export STAGELESS_LINK_LOG=raw
export STAGELESS_LINK_SESSION_DIR="$OUT"
export STAGELESS_LINK_DISCOVERY="$DISCOVERY"
echo "  discovery: $( (( DISCOVERY )) && echo on || echo off )"
"$DIR/launch.command"
