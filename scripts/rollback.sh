#!/usr/bin/env bash
# Restore the previous Next.js build and restart the service.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -d .next.prev ]]; then
  echo ".next.prev is missing; nothing to roll back." >&2
  exit 1
fi

rm -rf .next
mv .next.prev .next
sudo systemctl restart mail-admin
echo "Rolled back to the previous build."
