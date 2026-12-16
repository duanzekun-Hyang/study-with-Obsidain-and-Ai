#!/usr/bin/env bash
# 第 31 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/31"
[ ! -d "$BASE" ] && for d in /home/*/practice/31; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 31 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/31-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""; F="$BASE/star-draft.txt"
if [ ! -s "$F" ]; then r=1; h="缺少 star-draft.txt"
else
  sz="$(wc -c < "$F")"
  [ "$sz" -lt 500 ] && r=1 && h="${h} star-draft.txt 内容过短(${sz}字节);"
  for sec in '\[PROJECT1_STAR\]' '\[PROJECT2_STAR\]' '\[EXPERIENCE_BRIDGE\]' '\[TOP5_QA\]'; do
    grep -qE "$sec" "$F" || { r=1; h="${h} 缺少分段 $sec;"; }
  done
fi
add_result "任务1：双项目 STAR 讲述稿、经历衔接与 5 大深挖追问提纲完备" "$r" "$h"
finish
