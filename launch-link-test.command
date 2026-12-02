#!/bin/bash
# Starts STAGELESS exactly like launch.command, with the STAGELESS Link test log recording from launch.
# Add "raw" as an argument to also record the Rekordbox window's raw text:  ./launch-link-test.command raw
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
export STAGELESS_LINK_LOG="${1:-1}"
echo "STAGELESS Link test log: recording from launch (STAGELESS_LINK_LOG=$STAGELESS_LINK_LOG). The file path is written to logs/main.log."
exec "$DIR/launch.command"
