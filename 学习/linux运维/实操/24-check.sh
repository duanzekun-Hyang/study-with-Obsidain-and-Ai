#!/usr/bin/env bash
# 第 24 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/24"
[ ! -d "$BASE" ] && for d in /home/*/practice/24; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 24 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/24-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
[ ! -s "$BASE/host-ps.out" ] || ! grep -q 'sleep 60' "$BASE/host-ps.out" && r=1 && h="${h} host-ps.out 缺少 sleep 60 宿主机进程记录;"
[ ! -s "$BASE/volume-test.out" ] || ! grep -q 'EPHEMERAL_LOST=OK' "$BASE/volume-test.out" && r=1 && h="${h} volume-test.out 缺少 EPHEMERAL_LOST=OK;"
[ ! -s "$BASE/volume-test.out" ] || ! grep -q 'persistent_ok' "$BASE/volume-test.out" && r=1 && h="${h} volume-test.out 缺少 persistent_ok;"
add_result "任务1：宿主机透视容器进程与 Named Volume 持久化实验验证通过" "$r" "$h"
finish
