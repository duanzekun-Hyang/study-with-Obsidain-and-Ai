#!/usr/bin/env bash
# 第 16 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/16"
[ ! -d "$BASE" ] && for d in /home/*/practice/16; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 16 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/16-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

# 任务 1
r=0; h=""
[ ! -s "$BASE/flock-test.out" ] || ! grep -q 'FLOCK_BLOCKED=OK' "$BASE/flock-test.out" && r=1 && h="${h} flock-test.out 缺少 FLOCK_BLOCKED=OK;"
[ ! -s "$BASE/timer-cal.out" ] || ! grep -qi 'Next elapse' "$BASE/timer-cal.out" && r=1 && h="${h} timer-cal.out 缺少 systemd-analyze calendar 输出;"
add_result "任务1：flock -n 并发拦截与 systemd-analyze calendar 校验通过" "$r" "$h"

# 任务 2
r=0; h=""
[ ! -x "$BASE/heartbeat.sh" ] && r=1 && h="${h} heartbeat.sh 不存在或无 +x;"
[ ! -s "$BASE/crontab-snapshot.txt" ] || ! grep -q 'flock -n' "$BASE/crontab-snapshot.txt" && r=1 && h="${h} crontab-snapshot.txt 缺少 flock -n 调度条目;"
[ ! -s "$BASE/heartbeat.log" ] || ! grep -q 'heartbeat ok' "$BASE/heartbeat.log" && r=1 && h="${h} heartbeat.log 尚无定时写入记录;"
add_result "任务2：带 flock -n 排他锁的每分钟心跳 cron 配置与落盘验证通过" "$r" "$h"
finish
