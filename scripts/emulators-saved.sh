#!/usr/bin/env bash
#
# The test servers, but they REMEMBER.
#
#   npm run emulators:saved
#
# Plain `npm run emulators` starts empty every time and throws everything
# away when it stops — accounts, closets, posts. This one loads
# backend/emulator-data/ on start, saves it again on a normal stop
# (Ctrl-C), and also saves every 5 minutes, because closing the tab or
# the laptop sleeping skips the save-on-stop.
#
# backend/emulator-data/ is git-ignored: it holds test accounts and
# inlined photos, never something to commit.
#
# `npm run seed` still wipes and refills it. Run it only when you WANT
# a fresh fake campus.

set -euo pipefail
cd "$(dirname "$0")/../backend"

DATA=emulator-data
PROJECT=demo-loane

# Every 5 minutes, once the servers are up, save a copy. Stops when the
# servers do.
(
  sleep 60
  while curl -s -o /dev/null http://127.0.0.1:4400/emulators; do
    npx firebase emulators:export "$DATA" --project "$PROJECT" --force >/dev/null 2>&1 || true
    sleep 300
  done
) &
SAVER=$!
trap 'kill $SAVER 2>/dev/null || true' EXIT

if [ -f "$DATA/firebase-export-metadata.json" ]; then
  echo "Loading saved test data from backend/$DATA"
  npx firebase emulators:start --project="$PROJECT" --import="$DATA" --export-on-exit="$DATA"
else
  echo "No saved test data yet; starting empty. Run npm run seed to fill it."
  npx firebase emulators:start --project="$PROJECT" --export-on-exit="$DATA"
fi
