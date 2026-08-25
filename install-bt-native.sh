#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENGINE_DIR="$APP_DIR/engine"
STORAGE_DIR="$APP_DIR/storage"
SERVICE_NAME="fmthive-web"
LEGACY_SERVICE_NAME="flyingmouse-web"
SYSTEMD_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
NODE_BIN="/usr/bin/node"
NPM_BIN="/usr/bin/npm"
RUN_USER="www"
RUN_GROUP="www"
ENGINE_REPO="${FLYINGMOUSE_ENGINE_REPO:-https://github.com/LaoFeng-mouse/flyingmouse-format.git}"
ENGINE_REF="${FLYINGMOUSE_ENGINE_REF:-main}"

info(){ printf '\033[1;34m[信息]\033[0m %s\n' "$*"; }
ok(){ printf '\033[1;32m[完成]\033[0m %s\n' "$*"; }
warn(){ printf '\033[1;33m[提示]\033[0m %s\n' "$*"; }
die(){ printf '\033[1;31m[错误]\033[0m %s\n' "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "请使用 root 执行：bash install-bt-native.sh"
[[ -f /etc/os-release ]] || die "无法识别系统。"
# shellcheck disable=SC1091
source /etc/os-release
info "系统：${PRETTY_NAME:-$ID $VERSION_ID}"
command -v dnf >/dev/null 2>&1 || die "此安装包面向 CentOS Stream / RHEL 9 系宝塔服务器，需要 dnf。"

info "安装基础工具…"
dnf -y -q install git curl ca-certificates tar unzip findutils procps-ng >/dev/null

info "确保系统 Node.js 22 可用（固定使用 /usr/bin/node）…"
if [[ ! -x "$NODE_BIN" ]] || ! "$NODE_BIN" -e 'process.exit(Number(process.versions.node.split(".")[0])>=22?0:1)' 2>/dev/null; then
  dnf -y module reset nodejs >/dev/null || true
  dnf -y module enable nodejs:22 >/dev/null
  dnf -y install nodejs npm
fi
[[ -x "$NODE_BIN" && -x "$NPM_BIN" ]] || die "Node.js/npm 安装失败。"
"$NODE_BIN" -e 'if(Number(process.versions.node.split(".")[0])<22)process.exit(1)' || die "系统 /usr/bin/node 需要 Node.js 22+。"
ok "系统 Node：$($NODE_BIN -v) / npm：$($NPM_BIN -v)"
if command -v node >/dev/null 2>&1 && [[ "$(command -v node)" != "$NODE_BIN" ]]; then
  warn "当前宝塔终端 node 是 $(node -v 2>/dev/null || true)（$(command -v node)）；服务不会使用它。"
fi

info "安装/检查转换组件…"
dnf -y -q install epel-release >/dev/null 2>&1 || true
# LibreOffice / PDF / OCR / qpdf. Individual packages are best-effort because EL9 mirrors differ.
dnf -y install libreoffice-core libreoffice-writer libreoffice-calc libreoffice-impress poppler-utils tesseract qpdf ghostscript >/dev/null
# Optional OCR languages and RAW decoder.
dnf -y install tesseract-langpack-eng tesseract-langpack-chi_sim dcraw >/dev/null 2>&1 || true

if ! command -v ffmpeg >/dev/null 2>&1; then
  info "安装 FFmpeg（RPM Fusion Free）…"
  dnf -y install "https://mirrors.rpmfusion.org/free/el/rpmfusion-free-release-9.noarch.rpm" >/dev/null 2>&1 || true
  dnf -y install ffmpeg >/dev/null || die "FFmpeg 安装失败。请先在系统安装 ffmpeg 后重新运行本脚本。"
fi

for cmd in git ffmpeg pdftoppm qpdf tesseract; do command -v "$cmd" >/dev/null 2>&1 || die "缺少转换组件：$cmd"; done
command -v soffice >/dev/null 2>&1 || command -v libreoffice >/dev/null 2>&1 || die "缺少 LibreOffice。"
ok "系统转换组件已就绪"

info "准备 FlyingMouse Format 引擎…"
if [[ -d "$ENGINE_DIR/.git" ]]; then
  git -C "$ENGINE_DIR" remote set-url origin "$ENGINE_REPO" || true
  git -C "$ENGINE_DIR" fetch --depth=1 origin "$ENGINE_REF"
  git -C "$ENGINE_DIR" reset --hard FETCH_HEAD
else
  rm -rf "$ENGINE_DIR"
  git clone --depth=1 --branch "$ENGINE_REF" "$ENGINE_REPO" "$ENGINE_DIR"
fi
[[ -f "$ENGINE_DIR/server.js" ]] || die "引擎下载不完整：缺少 engine/server.js"

info "安装引擎运行依赖（不安装 Electron 开发依赖）…"
cd "$ENGINE_DIR"
if [[ -f package-lock.json ]]; then
  "$NPM_BIN" ci --omit=dev --no-audit --no-fund
else
  "$NPM_BIN" install --omit=dev --no-audit --no-fund
fi
ok "FlyingMouse 引擎依赖完成"

info "准备 FlyingMouse OCR 中英文语言模型…"
WEB_TESSDATA="$ENGINE_DIR/.web-tessdata"
mkdir -p "$WEB_TESSDATA"
ENG_MODEL="$(find "$ENGINE_DIR/node_modules/@tesseract.js-data/eng" -name 'eng.traineddata.gz' -type f -print -quit 2>/dev/null || true)"
CHI_MODEL="$(find "$ENGINE_DIR/node_modules/@tesseract.js-data/chi_sim" -name 'chi_sim.traineddata.gz' -type f -print -quit 2>/dev/null || true)"
if [[ -n "$ENG_MODEL" && -n "$CHI_MODEL" ]]; then
  cp -f "$ENG_MODEL" "$WEB_TESSDATA/eng.traineddata.gz"
  cp -f "$CHI_MODEL" "$WEB_TESSDATA/chi_sim.traineddata.gz"
  ok "OCR 中英文模型已准备"
else
  warn "未找到 tesseract.js 中英文 .traineddata.gz；OCR 可能显示不可用。"
fi

info "创建统一 storage/ 目录…"
mkdir -p "$STORAGE_DIR"/{runtime/uploads,runtime/converted,tmp,home,cache,config,logs}
if ! id "$RUN_USER" >/dev/null 2>&1; then
  warn "系统没有 www 用户，创建 www:www。"
  groupadd -r "$RUN_GROUP" 2>/dev/null || true
  useradd -r -g "$RUN_GROUP" -s /sbin/nologin -d "$STORAGE_DIR/home" "$RUN_USER" 2>/dev/null || true
fi
# 不对 APP_DIR 做 chown -R，避免触碰宝塔 immutable .user.ini。
chown -R "$RUN_USER:$RUN_GROUP" "$ENGINE_DIR" "$STORAGE_DIR"
chmod 750 "$STORAGE_DIR"

SOFFICE="$(command -v soffice || command -v libreoffice)"
TESSDATA="$ENGINE_DIR/.web-tessdata"

info "写入 systemd 服务…"
# 从早期 FlyingMouse Web 版本升级时，停止旧服务，避免占用 3000 端口。
if systemctl list-unit-files 2>/dev/null | grep -q "^${LEGACY_SERVICE_NAME}\.service"; then
  warn "检测到旧服务 ${LEGACY_SERVICE_NAME}.service，将迁移为 ${SERVICE_NAME}.service。"
  systemctl disable --now "$LEGACY_SERVICE_NAME" 2>/dev/null || true
  rm -f "/etc/systemd/system/${LEGACY_SERVICE_NAME}.service"
  rm -rf "/etc/systemd/system/${LEGACY_SERVICE_NAME}.service.d"
fi
cat > "$SYSTEMD_FILE" <<SERVICE
[Unit]
Description=FmtHive - BaoTa Native
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$RUN_USER
Group=$RUN_GROUP
WorkingDirectory=$APP_DIR
ExecStart=$NODE_BIN $APP_DIR/server.js
Restart=on-failure
RestartSec=3
TimeoutStopSec=20
Environment=NODE_ENV=production
Environment=PATH=/usr/bin:/usr/sbin:/bin:/sbin
Environment=HOST=127.0.0.1
Environment=PORT=3000
Environment=TRUST_PROXY=1
Environment=API_RATE_LIMIT=60
Environment=CONVERT_RATE_LIMIT=12
Environment=REQUEST_TIMEOUT_MS=1200000
Environment=MAX_BODY_BYTES=576716800
Environment=FLYINGMOUSE_ROOT=$ENGINE_DIR
Environment=FLYINGMOUSE_STORAGE_DIR=$STORAGE_DIR
Environment=FLYINGMOUSE_RUNTIME_DIR=$STORAGE_DIR/runtime
Environment=FLYINGMOUSE_LOG_FILE=$STORAGE_DIR/logs/flyingmouse-format-debug.log
Environment=FLYINGMOUSE_FFMPEG_PATH=/usr/bin/ffmpeg
Environment=FLYINGMOUSE_LIBREOFFICE_PATH=$SOFFICE
Environment=FLYINGMOUSE_PDFTOPPM_PATH=/usr/bin/pdftoppm
Environment=FLYINGMOUSE_QPDF_PATH=/usr/bin/qpdf
Environment=FLYINGMOUSE_TESSDATA_PATH=$TESSDATA
Environment=TMPDIR=$STORAGE_DIR/tmp
Environment=TMP=$STORAGE_DIR/tmp
Environment=TEMP=$STORAGE_DIR/tmp
Environment=HOME=$STORAGE_DIR/home
Environment=XDG_CACHE_HOME=$STORAGE_DIR/cache
Environment=XDG_CONFIG_HOME=$STORAGE_DIR/config
NoNewPrivileges=true
PrivateTmp=false
StandardOutput=null
StandardError=null

[Install]
WantedBy=multi-user.target
SERVICE

systemctl daemon-reload
systemctl enable --now "$SERVICE_NAME"

info "等待网站与引擎启动…"
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3000/healthz >/tmp/fmthive-health.json 2>/dev/null; then break; fi
  sleep 1
done
if ! curl -fsS http://127.0.0.1:3000/healthz >/tmp/fmthive-health.json 2>/dev/null; then
  systemctl status "$SERVICE_NAME" --no-pager || true
  [[ -f "$STORAGE_DIR/logs/fmthive.log" ]] && tail -80 "$STORAGE_DIR/logs/fmthive.log" || true
  [[ -f "$STORAGE_DIR/logs/flyingmouse-format-debug.log" ]] && tail -80 "$STORAGE_DIR/logs/flyingmouse-format-debug.log" || true
  die "网站未通过健康检查。"
fi
ok "FmtHive（格式蜂巢）已启动：http://127.0.0.1:3000"
printf '\n健康检查：'; cat /tmp/fmthive-health.json; printf '\n\n'
printf '下一步：宝塔站点 → 反向代理 → http://127.0.0.1:3000（缓存关闭）\n'
printf '并参考《宝塔Nginx参数.conf》添加大文件与超时参数。\n'
