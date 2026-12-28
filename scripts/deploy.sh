#!/usr/bin/env bash
# Update an existing checkout from git, test, rebuild, migrate, and restart.
# Keeps the previous .next tree so a failed build or restart can roll back.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  echo ".env is missing." >&2
  exit 1
fi

PREV=".next.prev"
rm -rf "$PREV"
if [[ -d .next ]]; then
  cp -a .next "$PREV"
fi

rollback() {
  echo "Deploy failed; restoring the previous build." >&2
  if [[ -d "$PREV" ]]; then
    rm -rf .next
    mv "$PREV" .next
    sudo systemctl restart mail-admin || true
  fi
}
trap rollback ERR

git pull --ff-only
npm ci
npm test
npm run build
npx prisma migrate deploy
npm prune --omit=dev

sudo systemctl restart mail-admin
trap - ERR
rm -rf "$PREV"
echo "Deployed $(git rev-parse --short HEAD)"
