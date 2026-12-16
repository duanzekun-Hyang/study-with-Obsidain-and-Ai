#!/usr/bin/env bash
# 第 13 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/13"
[ ! -d "$BASE" ] && for d in /home/*/practice/13; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 13 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/13-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""; SC="$BASE/check-args.sh"; EC="$BASE/exit-codes.txt"
[ ! -f "$SC" ] && r=1 && h="${h} 缺少 check-args.sh;"
[ -f "$SC" ] && [ ! -x "$SC" ] && r=1 && h="${h} 缺少 +x;"
[ -f "$SC" ] && ! bash -n "$SC" 2>/dev/null && r=1 && h="${h} bash -n 失败;"
[ -f "$SC" ] && ! grep -q 'pipefail' "$SC" && r=1 && h="${h} 未开启 pipefail;"
[ -f "$SC" ] && ! grep -q '>&2' "$SC" && r=1 && h="${h} 报错未重定向至 stderr(>&2);"
if [ ! -s "$EC" ]; then r=1; h="${h} 缺少 exit-codes.txt;"
else
  grep -q 'NO_ARG_RC=1' "$EC" || { r=1; h="${h} NO_ARG_RC 应为 1;"; }
  grep -q 'OK_PORT_RC=0' "$EC" || { r=1; h="${h} OK_PORT_RC 应为 0;"; }
  grep -q 'BAD_PORT_RC=1' "$EC" || { r=1; h="${h} BAD_PORT_RC 应为 1;"; }
fi
add_result "任务1：防御性脚本 check-args.sh 参数校验、函数与退出码验证通过" "$r" "$h"
finish
