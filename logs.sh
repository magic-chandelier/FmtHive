#!/usr/bin/env bash
set -u
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "Ctrl+C 退出。"
tail -n 100 -F "$APP_DIR/storage/logs/fmthive.log" "$APP_DIR/storage/logs/flyingmouse-format-debug.log" 2>/dev/null
