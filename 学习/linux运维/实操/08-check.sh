#!/usr/bin/env bash
# 第 08 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/08"
[ ! -d "$BASE" ] && for d in /home/*/practice/08; do [ -d "$d" ] && BASE="$d" && break; done
PROJ="$(dirname "$BASE")/project/scripts"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() {
  echo ""; echo "通过 $PASS / $TOTAL"
  if [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ]; then
    { echo "# 第 08 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/08-验收结果.md"
  fi
}
add_result() {
  TOTAL=$((TOTAL + 1))
  if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'
  else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi
}
get_kv() { awk -F'=' -v k="$2" '{sub(/\r$/,""); key=$1; gsub(/^[[:space:]]+|[[:space:]]+$/,"",key); if(key==k){v=substr($0,index($0,"=")+1); gsub(/^[[:space:]]+|[[:space:]]+$/,"",v); print v; exit}}' "$1" 2>/dev/null; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
if [ ! -d "$BASE" ]; then
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，请先完成第 08 课实操。"$'\n'; finish; exit 0
fi

# 任务 1
r=0; h=""
[ ! -s "$BASE/top-snapshot.txt" ] && r=1 && h="${h} 缺少 top-snapshot.txt;"
[ ! -s "$BASE/top-mem.txt" ] && r=1 && h="${h} 缺少 top-mem.txt;"
if [ ! -f "$BASE/proc-inventory.txt" ]; then r=1; h="${h} 缺少 proc-inventory.txt;"
else
  for k in CpuCores MemTotal MemAvailable Load1m TopMemProc WhyFreeLowIsOk WhyKill9FailsOnZ; do
    v="$(get_kv "$BASE/proc-inventory.txt" "$k")"
    if [ -z "$v" ] || printf '%s' "$v" | grep -qE '[<>]'; then r=1; h="${h} 缺失或未填 ${k};"; fi
  done
  cores="$(get_kv "$BASE/proc-inventory.txt" CpuCores)"
  [ "$cores" != "$(nproc)" ] && r=1 && h="${h} CpuCores 期望 $(nproc);"
fi
add_result "任务1：本机核数、内存水位与 Top 5 进程盘点完整" "$r" "${h:-请核对 proc-inventory.txt}"

# 任务 2
r=0; h=""
if [ ! -s "$BASE/signal-lab.txt" ]; then r=1; h="缺少 signal-lab.txt"
else
  grep -q 'sleep' "$BASE/signal-lab.txt" || { r=1; h="${h} 缺少 sleep 进程记录;"; }
  grep -q '10' "$BASE/signal-lab.txt" || { r=1; h="${h} 缺少 nice 值 10 记录;"; }
  grep -q 'SIGNAL_EXIT=OK' "$BASE/signal-lab.txt" || { r=1; h="${h} 缺少 SIGNAL_EXIT=OK 退出确认;"; }
fi
add_result "任务2：nice 与 kill -15 信号演练完成且进程已干净退出" "$r" "$h"

# 任务 3
r=0; h=""; SC="$PROJ/proc-audit.sh"; OUT="$BASE/proc-audit.out"
[ ! -f "$SC" ] && r=1 && h="${h} 缺少 $SC;"
[ -f "$SC" ] && [ ! -x "$SC" ] && r=1 && h="${h} proc-audit.sh 缺少执行权限(chmod u+x);"
[ -f "$SC" ] && ! bash -n "$SC" 2>/dev/null && r=1 && h="${h} proc-audit.sh bash -n 语法失败;"
[ -f "$SC" ] && grep -q 'TODO' "$SC" && r=1 && h="${h} proc-audit.sh 仍有未删除的 TODO;"
if [ ! -s "$OUT" ]; then r=1; h="${h} 缺少 proc-audit.out;"
else
  for pat in 'CPU_CORES=[0-9]' 'LOAD_1M=[0-9]' 'MEM_AVAIL=' 'ZOMBIE_COUNT=' '检查结束'; do
    grep -qE "$pat" "$OUT" || { r=1; h="${h} proc-audit.out 缺少 $pat;"; }
  done
fi
add_result "任务3：proc-audit.sh 已补全可执行且巡检输出完整" "$r" "$h"
finish
