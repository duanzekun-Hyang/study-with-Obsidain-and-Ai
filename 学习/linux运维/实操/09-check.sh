#!/usr/bin/env bash
# 第 09 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/09"
[ ! -d "$BASE" ] && for d in /home/*/practice/09; do [ -d "$d" ] && BASE="$d" && break; done
PROJ="$(dirname "$BASE")/project/scripts"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() {
  echo ""; echo "通过 $PASS / $TOTAL"
  if [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ]; then
    { echo "# 第 09 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/09-验收结果.md"
  fi
}
add_result() {
  TOTAL=$((TOTAL + 1))
  if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'
  else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi
}
get_kv() { awk -F'=' -v k="$2" '{sub(/\r$/,""); gsub(/^[[:space:]]+|[[:space:]]+$/,"",$1); if($1==k){v=substr($0,index($0,"=")+1); gsub(/^[[:space:]]+|[[:space:]]+$/,"",v); print v; exit}}' "$1" 2>/dev/null; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
if [ ! -d "$BASE" ]; then
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，请先完成第 09 课实操。"$'\n'; finish; exit 0
fi

# 任务 1
r=0; h=""
[ ! -s "$BASE/core-pkgs.txt" ] && r=1 && h="${h} 缺少 core-pkgs.txt;"
if [ ! -f "$BASE/pkg-inventory.txt" ]; then r=1; h="${h} 缺少 pkg-inventory.txt;"
else
  for k in SourceFile SourceFormat SuiteCodename PrimaryURI SsOwnerPkg RhelEquivalentCmd WhySignedBy; do
    v="$(get_kv "$BASE/pkg-inventory.txt" "$k")"
    if [ -z "$v" ] || printf '%s' "$v" | grep -qE '[<>]'; then r=1; h="${h} 缺失或未填 ${k};"; fi
  done
  [ "$(get_kv "$BASE/pkg-inventory.txt" SourceFormat)" != "deb822" ] && r=1 && h="${h} SourceFormat 应为 deb822;"
  [ "$(get_kv "$BASE/pkg-inventory.txt" SsOwnerPkg)" != "iproute2" ] && r=1 && h="${h} SsOwnerPkg 应为 iproute2;"
fi
add_result "任务1：deb822 软件源与核心包盘点准确" "$r" "$h"

# 任务 2
r=0; h=""; SC="$PROJ/pkg-audit.sh"; OUT="$BASE/pkg-audit.out"
[ ! -f "$SC" ] && r=1 && h="${h} 缺少 $SC;"
[ -f "$SC" ] && [ ! -x "$SC" ] && r=1 && h="${h} pkg-audit.sh 缺少 +x 权限;"
[ -f "$SC" ] && ! bash -n "$SC" 2>/dev/null && r=1 && h="${h} pkg-audit.sh 语法错误;"
[ -f "$SC" ] && grep -q 'TODO' "$SC" && r=1 && h="${h} pkg-audit.sh 仍有 TODO;"
if [ ! -s "$OUT" ]; then r=1; h="${h} 缺少 pkg-audit.out;"
else
  for pat in 'SOURCE_FORMAT=deb822' 'SS_PKG=iproute2' 'PRIMARY_URI=http' 'NGINX_VER=' '检查结束'; do
    grep -qE "$pat" "$OUT" || { r=1; h="${h} pkg-audit.out 缺少 $pat;"; }
  done
fi
add_result "任务2：pkg-audit.sh 已补全可执行且输出完整" "$r" "$h"
finish
