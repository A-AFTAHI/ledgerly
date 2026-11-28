#!/usr/bin/env bash
set -euo pipefail

# Drop all data, rebuild images, and re-seed from scratch.
cd "$(dirname "$0")/.."

echo "Stopping stack and removing volumes..."
docker compose down -v

echo "Rebuilding and starting..."
docker compose up --build -d

echo "Done. App: http://localhost:8080  Mail: http://localhost:8025"
