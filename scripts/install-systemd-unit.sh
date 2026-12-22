#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SERVICE_USER="${MAIL_ADMIN_SERVICE_USER:-mailadmin}"
NODE_BIN="${MAIL_ADMIN_NODE_BIN:-$(command -v node)}"
UNIT_PATH="/etc/systemd/system/mail-admin.service"
TMP_UNIT="$(mktemp)"
cat > "$TMP_UNIT" <<EOF
[Unit]
Description=Mail Admin
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
Type=simple
User=${SERVICE_USER}
WorkingDirectory=${ROOT}
Environment=NODE_ENV=production
Environment=MAIL_ADMIN_NODE_BIN=${NODE_BIN}
ExecStart=/bin/bash ${ROOT}/deploy/start.sh
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadWritePaths=${ROOT}
ProtectHome=true

[Install]
WantedBy=multi-user.target
EOF
sudo cp "$TMP_UNIT" "$UNIT_PATH"
rm -f "$TMP_UNIT"
sudo systemctl daemon-reload
