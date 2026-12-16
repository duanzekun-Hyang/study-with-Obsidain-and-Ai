#!/usr/bin/env bash
# M2 进程与资源只读巡检脚本（第 08 课项目产物）
set -u

WARN_COUNT=0
echo "=== M2 进程与资源巡检 ==="
echo "时间：$(date '+%Y-%m-%d %H:%M:%S')"
echo "主机：$(hostname 2>/dev/null)  用户：$(id -un)"

# TODO: 用 nproc 获取本机 CPU 核心数，赋值给 CPU_CORES
CPU_CORES=""

# TODO: 用 awk '{print $1}' /proc/loadavg 获取 1 分钟平均负载，赋值给 LOAD_1M
LOAD_1M=""

if [[ "$CPU_CORES" =~ ^[0-9]+$ ]]; then
  echo "CPU_CORES=${CPU_CORES}"
else
  echo "CPU_CORES=UNKNOWN"
  WARN_COUNT=$((WARN_COUNT + 1))
fi

if [[ "$LOAD_1M" =~ ^[0-9]+(\.[0-9]+)?$ ]]; then
  echo "LOAD_1M=${LOAD_1M}"
else
  echo "LOAD_1M=UNKNOWN"
  WARN_COUNT=$((WARN_COUNT + 1))
fi

MEM_AVAIL="$(free -h | awk '/^Mem:/ {print $7}')"
echo "MEM_AVAIL=${MEM_AVAIL:-UNKNOWN}"

ZOMBIE_COUNT="$(ps -eo stat= | grep -c '^Z' || true)"
echo "ZOMBIE_COUNT=${ZOMBIE_COUNT}"
if [ "$ZOMBIE_COUNT" -gt 0 ]; then
  echo "WARN: 发现 ${ZOMBIE_COUNT} 个僵尸进程"
  WARN_COUNT=$((WARN_COUNT + 1))
fi

echo ""
echo "检查结束：告警数 ${WARN_COUNT}"
exit 0
