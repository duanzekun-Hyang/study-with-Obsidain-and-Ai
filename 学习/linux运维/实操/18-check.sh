#!/usr/bin/env bash
# 第 18 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/18"
[ ! -d "$BASE" ] && for d in /home/*/practice/18; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 18 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/18-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }
get_kv() { awk -F'=' -v k="$2" '{sub(/\r$/,""); gsub(/^[[:space:]]+|[[:space:]]+$/,"",$1); if($1==k){v=substr($0,index($0,"=")+1); gsub(/^[[:space:]]+|[[:space:]]+$/,"",v); print v; exit}}' "$1" 2>/dev/null; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
for f in ip-addr.out ip-route.out ss-listen.out tcp-states.out net-inventory.txt; do
  [ ! -s "$BASE/$f" ] && r=1 && h="${h} 缺少 $f;"
done
if [ -f "$BASE/net-inventory.txt" ]; then
  [ "$(get_kv "$BASE/net-inventory.txt" DangerousState)" != "CLOSE_WAIT" ] && r=1 && h="${h} DangerousState 应为 CLOSE_WAIT;"
  [ -z "$(get_kv "$BASE/net-inventory.txt" DefaultGateway)" ] && r=1 && h="${h} 缺少 DefaultGateway;"
  [ -z "$(get_kv "$BASE/net-inventory.txt" PrivateCIDR)" ] && r=1 && h="${h} 缺少 PrivateCIDR;"
fi
add_result "任务1：本机网卡/路由/端口与 TCP 状态基线盘点完整准确" "$r" "$h"
finish
