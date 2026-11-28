#!/usr/bin/env bash
set -euo pipefail

# Copy the SAST scope (app/ only) into a clean folder for tools that take a
# directory. Build output and dependencies are excluded.
cd "$(dirname "$0")/.."

OUT="${1:-sast-target}"

rm -rf "$OUT"
mkdir -p "$OUT"

# Copy app/ preserving structure, excluding node_modules and build artifacts.
if command -v rsync >/dev/null 2>&1; then
  rsync -a \
    --exclude 'node_modules' \
    --exclude 'dist' \
    --exclude 'build' \
    app/ "$OUT/app/"
else
  cp -r app "$OUT/app"
  find "$OUT/app" -type d \( -name node_modules -o -name dist -o -name build \) -prune -exec rm -rf {} +
fi

echo "SAST target written to: $OUT/app"
echo "Point Semgrep / CodeQL / SonarQube at this folder (application code only)."
