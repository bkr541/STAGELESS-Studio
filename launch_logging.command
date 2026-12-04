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
# Usage:   ./launch_logging.command                  everything: Maximum Accessibility Discovery, screenshots every 3 s, and the test guide,
#                                                    which opens by itself in a second Terminal window. Nothing in Rekordbox is switched on
#                                                    until you reach that step in the guide. Not during a performance.
#          ./launch_logging.command --phase <name>   the same, with the guide limited to one phase (e.g. baseline)
#          ./launch_logging.command --no-guide       maximum mode without opening the guide
#          ./launch_logging.command --basic          the lighter recording only: no activation, no guide, screenshots every second
#          ./launch_logging.command --no-shots       without the screenshots
#          ./launch_logging.command --no-discovery   without the Accessibility discovery
#          ./launch_logging.command --check          build, prepare, take screenshots, report, and exit without starting STAGELESS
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

SHOTS=1; CHECK=0; DISCOVERY=1; MAX=1; GUIDE=1; PHASE=""
USAGE="use --phase <name>, --no-guide, --basic, --no-shots, --no-discovery or --check"
while (( $# )); do
  case "$1" in
    --no-shots) SHOTS=0 ;;
    --check) CHECK=1 ;;
    --max) MAX=1 ;; # the default; still accepted
    --basic) MAX=0 ;;
    --no-guide) GUIDE=0 ;;
    --phase) PHASE="${2:-}"; [[ "$PHASE" =~ ^[a-z-]+$ ]] || { echo "--phase needs a phase name ($USAGE)"; exit 2; }; shift ;;
    --no-discovery) DISCOVERY=0 ;;
    *) echo "Unknown option: $1 ($USAGE)"; exit 2 ;;
  esac
  shift
done
(( DISCOVERY )) || MAX=0
(( MAX )) || GUIDE=0
SHOT_EVERY=1; (( MAX )) && SHOT_EVERY=3

if (( DISCOVERY )); then
  # A recording must not run readers older than their sources.
  echo "Building the STAGELESS Link readers..."
  node scripts/build-rekordbox-link.mjs || { echo "The readers did not build; stopping."; exit 1; }
fi
if (( MAX )); then
  FREE_GB=$(df -g "$DIR" | awk 'NR==2 {print $4}')
  echo "Free disk space: ${FREE_GB} GB"
  if (( FREE_GB < 5 )); then
    echo "WARNING: a maximum run can write more than 1 GB. Recording stops by itself below 800 MB free. Free more space if you can."
  fi
fi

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
  echo "screenshots=$SHOTS (every $SHOT_EVERY s, shots/shot-<epoch seconds>.jpg)"
  echo "discovery=$DISCOVERY"
  echo "maximum=$MAX"
} > "$OUT/session.txt"

SHOT_PID=""
shot_loop() {
  while true; do
    screencapture -x -t jpg "$OUT/shots/shot-$(date +%s).jpg" 2>/dev/null
    sleep "$SHOT_EVERY"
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
    if (( MAX )); then
      node scripts/rekordbox-coverage-check.mjs "$OUT" || echo "Coverage check did not pass: read reports/coverage-check.md in the session folder."
    fi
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
  echo "  screenshots: every $SHOT_EVERY s (stop by quitting STAGELESS, or Ctrl-C here)"
fi

echo "  mode: $( (( MAX )) && echo 'maximum accessibility discovery' || echo basic )"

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
export STAGELESS_LINK_DISCOVERY_MAX="$MAX"
echo "  discovery: $( (( DISCOVERY )) && echo on || echo off )"

if (( MAX )); then
  # The guide needs its own window: this one shows the app until STAGELESS quits. It waits there for the discovery reader.
  GUIDE_FILE="$OUT/guide.command"
  {
    echo '#!/bin/bash'
    echo 'export PATH="/opt/homebrew/opt/node@22/bin:/usr/local/opt/node@22/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"'
    echo 'if [[ -s "$HOME/.nvm/nvm.sh" ]]; then source "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true; nvm use --silent >/dev/null 2>&1 || true; fi'
    printf 'cd %q || exit 1\n' "$DIR"
    printf 'node scripts/rekordbox-max-guide.mjs %q' "$OUT"
    [[ -n "$PHASE" ]] && printf ' --phase %q' "$PHASE"
    echo
    echo 'read -r -p "Press Return to close this window. "'
  } > "$GUIDE_FILE"
  chmod +x "$GUIDE_FILE"
  if (( GUIDE )) && "${LINK_GUIDE_OPEN:-open}" "$GUIDE_FILE"; then
    echo "  TEST GUIDE: opened in a second Terminal window. Follow it there."
    echo "  Keep that window from covering Rekordbox's browser. To reopen it: open \"$GUIDE_FILE\""
  else
    echo "  TEST GUIDE not opened. To start it: open \"$GUIDE_FILE\""
  fi
fi

"${LINK_APP_LAUNCHER:-$DIR/launch.command}"
