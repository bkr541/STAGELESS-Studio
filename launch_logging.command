#!/bin/bash
# STAGELESS launcher for analysing the Rekordbox / STAGELESS Link integration.
#
# Starts STAGELESS exactly like launch.command, and from that moment records everything needed to check the integration afterwards:
#   1. the STAGELESS Link test log, in raw mode: every reading the app takes of Rekordbox, with both decks' values, the reader's read
#      time and the raw text of Rekordbox's window (several MB a minute);
#   2. a screenshot of the whole screen once a second, timestamped, to pair with the readings;
#   3. the app's main log from this run, and a short session note (versions, start time).
# Everything is collected in  artifacts/link-test/<start time>/  when STAGELESS quits (artifacts/ is git-ignored).
#
# Usage:   ./launch_logging.command              all of the above
#          ./launch_logging.command --no-shots   without the screenshots
#          ./launch_logging.command --check      prepare, take two screenshots, report, and exit without starting STAGELESS
#
# The screenshots capture your whole screen: close anything private first. macOS asks once for Screen Recording permission for Terminal,
# and STAGELESS asks for Accessibility permission the first time Integration is on. About 1 MB per screenshot: 5 minutes is about 300 MB.
set -uo pipefail

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

SHOTS=1; CHECK=0
for arg in "$@"; do
  case "$arg" in
    --no-shots) SHOTS=0 ;;
    --check) CHECK=1 ;;
    *) echo "Unknown option: $arg (use --no-shots or --check)"; exit 2 ;;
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

export STAGELESS_LINK_LOG=raw
"$DIR/launch.command"
