#!/usr/bin/env bash
# 第 19 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/19"
[ ! -d "$BASE" ] && for d in /home/*/practice/19; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 19 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/19-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }
get_kv() { awk -F'=' -v k="$2" '{sub(/\r$/,""); gsub(/^[[:space:]]+|[[:space:]]+$/,"",$1); if($1==k){v=substr($0,index($0,"=")+1); gsub(/^[[:space:]]+|[[:space:]]+$/,"",v); print v; exit}}' "$1" 2>/dev/null; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
for f in nsswitch.out dig.out nc-8080.out curl-8080.out dns-net-notes.txt; do
  [ ! -s "$BASE/$f" ] && r=1 && h="${h} 缺少 $f;"
done
if [ -f "$BASE/dns-net-notes.txt" ]; then
  [ "$(get_kv "$BASE/dns-net-notes.txt" HostsBeforeDns)" != "yes" ] && r=1 && h="${h} HostsBeforeDns 应为 yes;"
  [ "$(get_kv "$BASE/dns-net-notes.txt" PingFailMeansPortDown)" != "no" ] && r=1 && h="${h} PingFailMeansPortDown 应为 no;"
  [ "$(get_kv "$BASE/dns-net-notes.txt" MtrMidHopLossIsFake)" != "yes" ] && r=1 && h="${h} MtrMidHopLossIsFake 应为 yes;"
fi
add_result "任务1：DNS 解析顺序、四层 nc/HTTP 探测与两错觉判断通过" "$r" "$h"
finish
