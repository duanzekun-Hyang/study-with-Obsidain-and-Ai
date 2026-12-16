#!/usr/bin/env bash
# 第 30 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/30"
[ ! -d "$BASE" ] && for d in /home/*/practice/30; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 30 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/30-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""; LOG="$BASE/drill-log.txt"
ss -tln | grep -q ':9130\b' && r=1 && h="${h} 练习端口 9130 仍有残留进程占用;"
if [ ! -s "$LOG" ]; then r=1; h="${h} 缺少 drill-log.txt;"
else
  for k in FAULT_PORT=FIXED FAULT_PERM=FIXED FAULT_GHOST=FIXED FAULT_EXEC203=FIXED; do
    grep -q "$k" "$LOG" || { r=1; h="${h} drill-log.txt 缺少 $k;"; }
  done
fi
add_result "任务1：四类典型生产故障分步演练与清场全部通过" "$r" "$h"
finish
