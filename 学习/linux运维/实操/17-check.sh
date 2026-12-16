#!/usr/bin/env bash
# 第 17 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/17"
[ ! -d "$BASE" ] && for d in /home/*/practice/17; do [ -d "$d" ] && BASE="$d" && break; done
PROJ="$(dirname "$BASE")/project/scripts"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 17 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/17-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

# 任务 1
r=0; h=""; SC="$PROJ/health-check.sh"
[ ! -f "$SC" ] && r=1 && h="${h} 缺少 $SC;"
[ -f "$SC" ] && [ ! -x "$SC" ] && r=1 && h="${h} health-check.sh 缺少 +x;"
[ -f "$SC" ] && ! bash -n "$SC" 2>/dev/null && r=1 && h="${h} bash -n 失败;"
[ -f "$SC" ] && grep -q 'TODO' "$SC" && r=1 && h="${h} 仍有未补全的 TODO;"
[ -f "$SC" ] && ! grep -q 'curl -fsS' "$SC" && r=1 && h="${h} 缺少 curl -fsS 业务级 HTTP 探活;"
[ -f "$SC" ] && ! grep -q 'MAX_RESTART_TRIES' "$SC" && r=1 && h="${h} 缺少连续失败熔断逻辑;"
[ -f "$SC" ] && ! grep -q 'apache2' "$SC" && r=1 && h="${h} 缺少保护宿主机既有服务黑名单;"
add_result "任务1：V3 版 health-check.sh 业务探活、3 次熔断与护栏黑名单均已就绪" "$r" "$h"

# 任务 2
r=0; h=""
[ ! -s "$BASE/crontab-health.txt" ] || ! grep -q 'health-check.sh' "$BASE/crontab-health.txt" && r=1 && h="${h} crontab-health.txt 缺少 health-check.sh;"
[ ! -s "$BASE/crontab-health.txt" ] || ! grep -q 'flock -n' "$BASE/crontab-health.txt" && r=1 && h="${h} crontab-health.txt 缺少 flock -n;"
[ ! -s "$BASE/health-check.log" ] || ! grep -q '\[OK\]' "$BASE/health-check.log" && r=1 && h="${h} health-check.log 缺少 [OK] 巡检记录;"
add_result "任务2：cron + flock 定时巡检已落盘连续日志" "$r" "$h"
finish
