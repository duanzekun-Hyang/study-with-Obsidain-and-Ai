#!/usr/bin/env bash
# 第 32 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/32"
[ ! -d "$BASE" ] && for d in /home/*/practice/32; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 32 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/32-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

# 故障 A
r=0; h=""
ss -tln | grep -q ':9131\b' && r=1 && h="127.0.0.1:9131 仍被占用，请定位并优雅释放"
add_result "任务1（故障A）：9131 端口占用已优雅释放" "$r" "$h"

# 故障 B
r=0; h=""
[ ! -f "$BASE/webroot/index.html" ] && r=1 && h="缺少 webroot/index.html"
[ -f "$BASE/webroot/index.html" ] && [ "$(stat -c '%a' "$BASE/webroot/index.html" 2>/dev/null)" != "644" ] && r=1 && h="index.html 应按最小权限修复为 644"
add_result "任务2（故障B）：webroot/index.html 已按最小权限 644 修复可读" "$r" "$h"

# 故障 C & D & 报告
r=0; h=""
systemctl is-active --quiet p04-broken.service || { r=1; h="${h} p04-broken.service 未恢复 active;"; }
curl -fsS --max-time 3 http://127.0.0.1:9132/ 2>/dev/null | grep -q 'P04 Blind Troubleshooting Fixed OK' || { r=1; h="${h} curl 访问 127.0.0.1:9132 未返回正确页面;"; }
add_result "任务3（故障D）：p04-broken.service 已修复并在 9132 正常响应" "$r" "$h"

r=0; h=""; RPT="$BASE/p04-report.txt"
if [ ! -s "$RPT" ]; then r=1; h="缺少 p04-report.txt 排障复盘报告"
else
  for tag in '\[故障A\]' '\[故障B\]' '\[故障C\]' '\[故障D\]'; do
    grep -qE "$tag" "$RPT" || { r=1; h="${h} 报告缺少 $tag;"; }
  done
fi
add_result "任务4（复盘报告）：P04 四故障完整排障报告已归档" "$r" "$h"
finish
