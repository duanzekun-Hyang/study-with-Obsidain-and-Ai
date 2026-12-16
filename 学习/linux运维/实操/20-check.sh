#!/usr/bin/env bash
# 第 20 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/20"
[ ! -d "$BASE" ] && for d in /home/*/practice/20; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 20 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/20-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }
get_kv() { awk -F'=' -v k="$2" '{sub(/\r$/,""); gsub(/^[[:space:]]+|[[:space:]]+$/,"",$1); if($1==k){v=substr($0,index($0,"=")+1); gsub(/^[[:space:]]+|[[:space:]]+$/,"",v); print v; exit}}' "$1" 2>/dev/null; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
ss -tln | grep -qE ':8081\b' || { r=1; h="${h} 8081 端口未监听;"; }
ss -tln | grep -qE ':80\b' || { r=1; h="${h} 宿主机 80 端口异常;"; }
ss -tln | grep -qE ':8080\b' || { r=1; h="${h} 宿主机 8080 端口异常;"; }
[ ! -s "$BASE/proxy-root.out" ] || ! grep -q 'Demo App 9000 OK' "$BASE/proxy-root.out" && r=1 && h="${h} proxy-root.out 缺少 Demo App 9000 OK;"
[ ! -s "$BASE/proxy-healthz.out" ] || ! grep -q 'gateway ok' "$BASE/proxy-healthz.out" && r=1 && h="${h} proxy-healthz.out 缺少 gateway ok;"
if [ -f "$BASE/nginx-notes.txt" ]; then
  [ "$(get_kv "$BASE/nginx-notes.txt" NoSlashUri)" != "/api/orders/1" ] && r=1 && h="${h} NoSlashUri 应为 /api/orders/1;"
  [ "$(get_kv "$BASE/nginx-notes.txt" WithSlashUri)" != "/orders/1" ] && r=1 && h="${h} WithSlashUri 应为 /orders/1;"
  [ "$(get_kv "$BASE/nginx-notes.txt" KeepaliveHttpVer)" != "1.1" ] && r=1 && h="${h} KeepaliveHttpVer 应为 1.1;"
else
  r=1; h="${h} 缺少 nginx-notes.txt;"
fi
add_result "任务1：8081 Nginx 反向代理上线、/healthz 探活与斜杠/长连接机制核验通过" "$r" "$h"
finish
