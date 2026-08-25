#!/usr/bin/env bash
set -u
echo "=== FmtHive systemd ==="
systemctl status fmthive-web --no-pager -l || true
echo
echo "=== health ==="
curl -sS http://127.0.0.1:3000/healthz || true
echo
echo "=== storage ==="
du -h --max-depth=2 "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/storage" 2>/dev/null | sort -h || true
