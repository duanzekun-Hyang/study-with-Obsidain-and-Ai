#!/usr/bin/env bash
# 第 15 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/15"
[ ! -d "$BASE" ] && for d in /home/*/practice/15; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 15 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/15-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }
get_kv() { awk -F'=' -v k="$2" '{sub(/\r$/,""); gsub(/^[[:space:]]+|[[:space:]]+$/,"",$1); if($1==k){v=substr($0,index($0,"=")+1); gsub(/^[[:space:]]+|[[:space:]]+$/,"",v); print v; exit}}' "$1" 2>/dev/null; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

# 任务 1
r=0; h=""
[ ! -s "$BASE/demo-journal.out" ] && r=1 && h="${h} 缺少 demo-journal.out;"
if [ ! -f "$BASE/logrotate-notes.txt" ]; then r=1; h="${h} 缺少 logrotate-notes.txt;"
else
  [ "$(get_kv "$BASE/logrotate-notes.txt" InodeChangedInStrategyA)" != "yes" ] && r=1 && h="${h} InodeChangedInStrategyA 应为 yes;"
  [ "$(get_kv "$BASE/logrotate-notes.txt" InodeChangedInStrategyB)" != "no" ] && r=1 && h="${h} InodeChangedInStrategyB 应为 no;"
  [ "$(get_kv "$BASE/logrotate-notes.txt" DebugFlagDryRun)" != "yes" ] && r=1 && h="${h} DebugFlagDryRun 应为 yes;"
  [ -z "$(get_kv "$BASE/logrotate-notes.txt" CopytruncateRisk)" ] && r=1 && h="${h} CopytruncateRisk 未填;"
fi
add_result "任务1：journalctl 日志留档与 logrotate 双策略 inode 辨析准确" "$r" "$h"

# 任务 2
r=0; h=""
[ ! -s "$BASE/demo-health.logrotate" ] && r=1 && h="${h} 缺少 demo-health.logrotate;"
if [ ! -s "$BASE/logrotate-dryrun.out" ]; then r=1; h="${h} 缺少 logrotate-dryrun.out(记得加 2>&1);"
else
  grep -qi 'reading config file' "$BASE/logrotate-dryrun.out" || { r=1; h="${h} logrotate-dryrun.out 缺少 reading config file;"; }
  grep -qi '^error:' "$BASE/logrotate-dryrun.out" && { r=1; h="${h} logrotate-dryrun.out 存在 error: 报错;"; }
fi
add_result "任务2：独立 logrotate 规则编写与 -d 干跑预演通过" "$r" "$h"
finish
