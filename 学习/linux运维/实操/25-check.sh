#!/usr/bin/env bash
# 第 25 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/25"
[ ! -d "$BASE" ] && for d in /home/*/practice/25; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 25 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/25-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
[ ! -f "$BASE/backend/Dockerfile" ] && r=1 && h="${h} 缺少 backend/Dockerfile;"
[ -f "$BASE/backend/Dockerfile" ] && ! grep -q 'USER nobody' "$BASE/backend/Dockerfile" && r=1 && h="${h} Dockerfile 缺少 USER nobody 非 root 降权;"
[ ! -f "$BASE/.env" ] && r=1 && h="${h} 缺少 .env;"
[ -f "$BASE/.env" ] && [ "$(stat -c '%a' "$BASE/.env" 2>/dev/null)" != "600" ] && r=1 && h="${h} .env 权限应为 600;"
[ ! -f "$BASE/compose.yaml" ] && r=1 && h="${h} 缺少 compose.yaml;"
[ -f "$BASE/compose.yaml" ] && ! grep -q 'healthcheck:' "$BASE/compose.yaml" && r=1 && h="${h} compose.yaml 缺少 healthcheck;"
[ -f "$BASE/compose.yaml" ] && ! grep -q '127.0.0.1:9125:8000' "$BASE/compose.yaml" && r=1 && h="${h} 端口未强绑 127.0.0.1:9125:8000;"
[ ! -s "$BASE/curl-25.out" ] || ! grep -q 'ok' "$BASE/curl-25.out" && r=1 && h="${h} curl-25.out 缺少 ok 响应;"
add_result "任务1：分层非 root Dockerfile、600 .env 与 healthcheck Compose 编排验收通过" "$r" "$h"
finish
