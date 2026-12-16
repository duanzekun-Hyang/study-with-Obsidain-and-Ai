#!/usr/bin/env bash
# 第 12 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/12"
[ ! -d "$BASE" ] && for d in /home/*/practice/12; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 12 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/12-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""; SC="$BASE/loop-check.sh"; OUT="$BASE/loop-check.out"
[ ! -f "$SC" ] && r=1 && h="${h} 缺少 loop-check.sh;"
[ -f "$SC" ] && [ ! -x "$SC" ] && r=1 && h="${h} 缺少 +x 权限;"
[ -f "$SC" ] && ! head -n 1 "$SC" | grep -q 'bash' && r=1 && h="${h} 首行应使用 bash shebang;"
[ -f "$SC" ] && ! bash -n "$SC" 2>/dev/null && r=1 && h="${h} bash -n 语法失败;"
if [ ! -s "$OUT" ]; then r=1; h="${h} 缺少 loop-check.out;"
else
  for pat in 'DISK_STATUS=' 'PORT_22=OPEN' 'PORT_80=OPEN' 'PORT_8080=OPEN' 'PORT_3306=OPEN' 'DIR_OK=/etc'; do
    grep -q "$pat" "$OUT" || { r=1; h="${h} 输出缺少 $pat;"; }
  done
fi
add_result "任务1：loop-check.sh 语法通过且多端口/目录巡检输出完整" "$r" "$h"
finish
