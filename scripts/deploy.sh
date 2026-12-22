#!/usr/bin/env bash
# Update an existing checkout from git, rebuild, migrate, and restart.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  echo ".env is missing." >&2
  exit 1
fi

git pull --ff-only
npm ci
npm run build
npx prisma migrate deploy
npm prune --omit=dev

sudo systemctl restart mail-admin
echo "Deployed $(git rev-parse --short HEAD)"
