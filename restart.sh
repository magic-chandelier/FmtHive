#!/usr/bin/env bash
set -e
systemctl restart fmthive-web
sleep 2
curl -fsS http://127.0.0.1:3000/healthz && echo
