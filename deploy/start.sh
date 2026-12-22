#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export NODE_ENV="${NODE_ENV:-production}"
args=()
if [[ -f .env ]]; then
  args+=(--env-file=.env)
fi
exec "${MAIL_ADMIN_NODE_BIN:-node}" "${args[@]}" node_modules/next/dist/bin/next start -H 127.0.0.1 -p "${PORT:-3020}"
