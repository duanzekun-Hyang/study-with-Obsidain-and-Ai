#!/usr/bin/env bash
# 第 14 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/14"
[ ! -d "$BASE" ] && for d in /home/*/practice/14; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 14 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/14-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

# 任务 1
r=0; h=""
[ ! -f /etc/systemd/system/demo-app.service ] && r=1 && h="${h} 缺少 /etc/systemd/system/demo-app.service;"
systemctl is-active --quiet demo-app.service || { r=1; h="${h} demo-app.service 未处于 active 状态;"; }
ss -tln | grep -q '127\.0\.0\.1:9000' || { r=1; h="${h} 127.0.0.1:9000 未在监听;"; }
curl -fsS --max-time 3 http://127.0.0.1:9000/ 2>/dev/null | grep -q 'Demo App 9000 OK' || { r=1; h="${h} curl 访问 127.0.0.1:9000 未返回 Demo App 9000 OK;"; }
add_result "任务1：demo-app.service 已启用、监听 127.0.0.1:9000 且 HTTP 访问正常" "$r" "$h"

# 任务 2
r=0; h=""; ST="$BASE/unit-status.txt"
if [ ! -s "$ST" ]; then r=1; h="缺少 unit-status.txt"
else
  grep -q 'ActiveState=active' "$ST" || { r=1; h="${h} 缺少 ActiveState=active;"; }
  grep -q 'MemoryMax=134217728' "$ST" || { r=1; h="${h} 缺少 MemoryMax=134217728(128M);"; }
  grep -q 'Max open files' "$ST" || { r=1; h="${h} 缺少 Max open files 句柄上限记录;"; }
fi
add_result "任务2：cgroup 内存上限与进程句柄限制已核验留档" "$r" "$h"
finish
