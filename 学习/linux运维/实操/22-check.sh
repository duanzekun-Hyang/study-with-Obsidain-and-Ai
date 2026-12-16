#!/usr/bin/env bash
# 第 22 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/22"
[ ! -d "$BASE" ] && for d in /home/*/practice/22; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 22 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/22-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }
get_kv() { awk -F'=' -v k="$2" '{sub(/\r$/,""); gsub(/^[[:space:]]+|[[:space:]]+$/,"",$1); if($1==k){v=substr($0,index($0,"=")+1); gsub(/^[[:space:]]+|[[:space:]]+$/,"",v); print v; exit}}' "$1" 2>/dev/null; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
[ ! -s "$BASE/ufw-status.txt" ] || ! grep -qi 'Status: active' "$BASE/ufw-status.txt" && r=1 && h="${h} ufw-status.txt 缺少 Status: active;"
[ ! -s "$BASE/tcpdump-lo.out" ] || ! grep -q '8081' "$BASE/tcpdump-lo.out" && r=1 && h="${h} tcpdump-lo.out 缺少 8081 抓包记录;"
if [ -f "$BASE/fw-notes.txt" ]; then
  [ "$(get_kv "$BASE/fw-notes.txt" UfwChain)" != "INPUT" ] && r=1 && h="${h} UfwChain 应为 INPUT;"
  [ "$(get_kv "$BASE/fw-notes.txt" SafeDockerBind)" != "127.0.0.1:9000:9000" ] && r=1 && h="${h} SafeDockerBind 应为 127.0.0.1:9000:9000;"
else
  r=1; h="${h} 缺少 fw-notes.txt;"
fi
add_result "任务1：UFW 基线、回环 tcpdump 抓包与 Docker 绕过 UFW 机制核验通过" "$r" "$h"
finish
