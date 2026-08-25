#!/usr/bin/env bash
set -u
printf '宝塔 PATH node: '; node -v 2>/dev/null || echo '无'
printf '系统 Node: '; /usr/bin/node -v 2>/dev/null || echo '无'
printf '系统 npm: '; /usr/bin/npm -v 2>/dev/null || echo '无'
for cmd in ffmpeg soffice libreoffice pdftoppm tesseract qpdf dcraw; do printf '%-12s ' "$cmd:"; command -v "$cmd" 2>/dev/null || echo '未安装'; done
echo '--- FmtHive service env ---'
systemctl show fmthive-web -p Environment 2>/dev/null | tr ' ' '\n' | grep -E 'FLYINGMOUSE|TMPDIR|HOME|XDG' || true
