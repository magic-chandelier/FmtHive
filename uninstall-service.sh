#!/usr/bin/env bash
set -e
[[ $EUID -eq 0 ]] || { echo "请使用 root 执行"; exit 1; }
systemctl disable --now fmthive-web 2>/dev/null || true
rm -f /etc/systemd/system/fmthive-web.service
rm -rf /etc/systemd/system/fmthive-web.service.d
# 兼容清理旧版本服务名。
systemctl disable --now flyingmouse-web 2>/dev/null || true
rm -f /etc/systemd/system/flyingmouse-web.service
rm -rf /etc/systemd/system/flyingmouse-web.service.d
systemctl daemon-reload
echo "已删除 FmtHive systemd 服务。网站源码、engine、storage 和系统转换组件未删除。"
