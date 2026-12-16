#!/usr/bin/env bash
# 第 11 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/11"
[ ! -d "$BASE" ] && for d in /home/*/practice/11; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() {
  echo ""; echo "通过 $PASS / $TOTAL"
  if [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ]; then
    { echo "# 第 11 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/11-验收结果.md"
  fi
}
add_result() {
  TOTAL=$((TOTAL + 1))
  if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'
  else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi
}

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
if [ ! -d "$BASE" ]; then
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，请先完成第 11 课实操。"$'\n'; finish; exit 0
fi

# 任务 1
r=0; h=""; RPT="$BASE/report.txt"
if [ ! -s "$RPT" ]; then r=1; h="缺少 report.txt"
else
  sz="$(wc -c < "$RPT")"
  [ "$sz" -lt 400 ] && r=1 && h="${h} report.txt 内容过短(${sz}字节);"
  for sec in '\[1\. 基础信息\]' '\[2\. 磁盘与挂载\]' '\[3\. 内存与进程\]' '\[4\. 软件包与源\]' '\[5\. 综合结论与风险提示\]'; do
    grep -qE "$sec" "$RPT" || { r=1; h="${h} 缺少分段 $sec;"; }
  done
  grep -q 'vda3' "$RPT" || { r=1; h="${h} 磁盘段缺少 /dev/vda3 实测数据;"; }
  grep -qi 'available' "$RPT" || { r=1; h="${h} 内存段缺少 available 指标;"; }
fi
add_result "任务1：五维手工版服务器体检报告结构与实测数据完整" "$r" "$h"

# 任务 2
r=0; h=""
[ ! -s "$BASE/m2-report.tar.gz" ] && r=1 && h="${h} 缺少 m2-report.tar.gz;"
[ ! -s "$BASE/m2-verify.out" ] || ! grep -q 'OK' "$BASE/m2-verify.out" && r=1 && h="${h} m2-verify.out 未通过 OK 校验;"
add_result "任务2：M2 体检报告归档与 SHA-256 指纹校验通过" "$r" "$h"
finish
