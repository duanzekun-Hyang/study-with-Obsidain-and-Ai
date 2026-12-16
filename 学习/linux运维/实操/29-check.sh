#!/usr/bin/env bash
# 第 29 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/29"
[ ! -d "$BASE" ] && for d in /home/*/practice/29; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 29 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/29-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }
get_kv() { awk -F'=' -v k="$2" '{sub(/\r$/,""); gsub(/^[[:space:]]+|[[:space:]]+$/,"",$1); if($1==k){v=substr($0,index($0,"=")+1); gsub(/^[[:space:]]+|[[:space:]]+$/,"",v); print v; exit}}' "$1" 2>/dev/null; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
[ ! -x "$BASE/capture-snapshot.sh" ] && r=1 && h="${h} 缺少可执行 capture-snapshot.sh;"
[ ! -s "$BASE/incident-snapshot.txt" ] || ! grep -q 'vda3' "$BASE/incident-snapshot.txt" && r=1 && h="${h} incident-snapshot.txt 缺少磁盘实测;"
if [ -f "$BASE/funnel-notes.txt" ]; then
  [ "$(get_kv "$BASE/funnel-notes.txt" SlaRollbackMinutes)" != "3" ] && r=1 && h="${h} SlaRollbackMinutes 应为 3;"
  [ -z "$(get_kv "$BASE/funnel-notes.txt" Layer5GhostCmd)" ] && r=1 && h="${h} 缺少 Layer5GhostCmd;"
else
  r=1; h="${h} 缺少 funnel-notes.txt;"
fi
add_result "任务1：10 秒只读现场快照脚本与五层排障漏斗决策表核验通过" "$r" "$h"
finish
