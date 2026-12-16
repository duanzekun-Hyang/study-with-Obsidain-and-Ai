#!/usr/bin/env bash
# 第 23 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/23"
[ ! -d "$BASE" ] && for d in /home/*/practice/23; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 23 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/23-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
ss -tln | grep -qE ':8443\b' || { r=1; h="${h} 8443 HTTPS 端口未监听;"; }
ss -tln | grep -qE ':8081\b' || { r=1; h="${h} 8081 HTTP 跳转端口未监听;"; }
ss -tln | grep -qE ':80\b' || { r=1; h="${h} 宿主机 80 服务异常;"; }
ss -tln | grep -qE ':8080\b' || { r=1; h="${h} 宿主机 8080 服务异常;"; }
[ ! -s "$BASE/redirect-301.out" ] || ! grep -q '301' "$BASE/redirect-301.out" && r=1 && h="${h} redirect-301.out 未包含 301 重定向;"
[ ! -s "$BASE/https-root.out" ] || ! grep -q 'Demo App 9000 OK' "$BASE/https-root.out" && r=1 && h="${h} https-root.out 未返回 Demo App 9000 OK;"
[ ! -s "$BASE/https-healthz.out" ] || ! grep -q 'gateway ok' "$BASE/https-healthz.out" && r=1 && h="${h} https-healthz.out 未返回 gateway ok;"
add_result "任务1：P02 8081→8443 301 跳转、IP SAN HTTPS 信任验收与既有服务零冲突全部通过" "$r" "$h"
finish
