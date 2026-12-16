#!/usr/bin/env bash
# 第 10 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/10"
[ ! -d "$BASE" ] && for d in /home/*/practice/10; do [ -d "$d" ] && BASE="$d" && break; done
PROJ="$(dirname "$BASE")/project/scripts"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() {
  echo ""; echo "通过 $PASS / $TOTAL"
  if [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ]; then
    { echo "# 第 10 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/10-验收结果.md"
  fi
}
add_result() {
  TOTAL=$((TOTAL + 1))
  if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'
  else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi
}

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
if [ ! -d "$BASE" ]; then
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，请先完成第 10 课实操。"$'\n'; finish; exit 0
fi

# 任务 1
r=0; h=""
[ ! -s "$BASE/src-backup.tar.gz" ] && r=1 && h="${h} 缺少非空 src-backup.tar.gz;"
[ ! -s "$BASE/verify.out" ] && r=1 && h="${h} 缺少 verify.out;"
[ -s "$BASE/verify.out" ] && ! grep -q 'OK' "$BASE/verify.out" && r=1 && h="${h} verify.out 未包含 OK;"
add_result "任务1：tar 归档与 sha256sum 完整性校验闭环通过" "$r" "$h"

# 任务 2
r=0; h=""
[ ! -f "$BASE/dst_slash/app.conf" ] && r=1 && h="${h} 缺少 dst_slash/app.conf;"
[ ! -f "$BASE/dst_slash/new.txt" ] && r=1 && h="${h} 缺少增量同步后的 dst_slash/new.txt;"
[ ! -f "$BASE/dst_noslash/src/app.conf" ] && r=1 && h="${h} 缺少不带斜杠对照产物 dst_noslash/src/app.conf;"
[ ! -s "$BASE/rsync-delta.out" ] || ! grep -q 'new.txt' "$BASE/rsync-delta.out" && r=1 && h="${h} rsync-delta.out 缺少 new.txt 增量记录;"
add_result "任务2：rsync 末尾斜杠对照与二次增量同步验证通过" "$r" "$h"

# 任务 3
r=0; h=""; SC="$PROJ/backup-verify.sh"; OUT="$BASE/backup-verify.out"
[ ! -f "$SC" ] && r=1 && h="${h} 缺少 $SC;"
[ -f "$SC" ] && [ ! -x "$SC" ] && r=1 && h="${h} backup-verify.sh 缺少 +x;"
[ -f "$SC" ] && ! bash -n "$SC" 2>/dev/null && r=1 && h="${h} backup-verify.sh 语法错;"
[ -f "$SC" ] && grep -q 'TODO' "$SC" && r=1 && h="${h} backup-verify.sh 仍有 TODO;"
if [ ! -s "$OUT" ]; then r=1; h="${h} 缺少 backup-verify.out;"
else
  grep -q 'SHA256_CHECK=OK' "$OUT" || { r=1; h="${h} 缺少 SHA256_CHECK=OK;"; }
  grep -q '检查结束' "$OUT" || { r=1; h="${h} 缺少检查结束汇总行;"; }
fi
add_result "任务3：backup-verify.sh 已补全可执行且校验通过" "$r" "$h"
finish
