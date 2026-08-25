#!/usr/bin/env bash
set -Eeuo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENGINE="$APP_DIR/engine"
[[ $EUID -eq 0 ]] || { echo "请使用 root 执行"; exit 1; }
[[ -d "$ENGINE/.git" ]] || { echo "engine 不存在，请先运行 install-bt-native.sh"; exit 1; }
systemctl stop fmthive-web
git -C "$ENGINE" fetch --depth=1 origin main
git -C "$ENGINE" reset --hard FETCH_HEAD
cd "$ENGINE"
/usr/bin/npm ci --omit=dev --no-audit --no-fund
mkdir -p "$ENGINE/.web-tessdata"
ENG_MODEL="$(find "$ENGINE/node_modules/@tesseract.js-data/eng" -name 'eng.traineddata.gz' -type f -print -quit 2>/dev/null || true)"
CHI_MODEL="$(find "$ENGINE/node_modules/@tesseract.js-data/chi_sim" -name 'chi_sim.traineddata.gz' -type f -print -quit 2>/dev/null || true)"
[[ -n "$ENG_MODEL" ]] && cp -f "$ENG_MODEL" "$ENGINE/.web-tessdata/eng.traineddata.gz"
[[ -n "$CHI_MODEL" ]] && cp -f "$CHI_MODEL" "$ENGINE/.web-tessdata/chi_sim.traineddata.gz"
chown -R www:www "$ENGINE"
systemctl start fmthive-web
sleep 2
curl -fsS http://127.0.0.1:3000/healthz && echo
