#!/usr/bin/env bash
# 第 27 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/27"
[ ! -d "$BASE" ] && for d in /home/*/practice/27; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 27 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/27-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
[ ! -s "$BASE/cgroup-ver.out" ] || ! grep -q 'cgroup2fs' "$BASE/cgroup-ver.out" && r=1 && h="${h} cgroup-ver.out 应包含 cgroup2fs;"
[ ! -s "$BASE/oom-inspect.out" ] || ! grep -q 'ExitCode=137' "$BASE/oom-inspect.out" && r=1 && h="${h} oom-inspect.out 缺少 ExitCode=137;"
[ ! -s "$BASE/oom-inspect.out" ] || ! grep -q 'OOMKilled=true' "$BASE/oom-inspect.out" && r=1 && h="${h} oom-inspect.out 缺少 OOMKilled=true;"
add_result "任务1：纯 cgroup v2 核验与 ExitCode=137 OOMKilled 取证通过" "$r" "$h"
finish
