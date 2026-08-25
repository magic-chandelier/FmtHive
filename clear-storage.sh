#!/usr/bin/env bash
set -Eeuo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STORAGE="$APP_DIR/storage"
mkdir -p "$STORAGE"
echo "清理前：$(du -sh "$STORAGE" 2>/dev/null | awk '{print $1}')"
find "$STORAGE" -mindepth 1 -delete
mkdir -p "$STORAGE"/{runtime/uploads,runtime/converted,tmp,home,cache,config,logs}
touch "$STORAGE/.keep"
chown -R www:www "$STORAGE"
echo "已清空 storage/：上传文件、转换结果、临时文件、缓存和应用日志均已删除。"
echo "网站服务未停止；若清理时正有转换任务，该任务可能失败。"
