#!/usr/bin/env bash
# M2 磁盘与挂载只读巡检脚本（第 07 课项目产物）
# 用途：检查根分区容量、根分区 inode、Swap 启用状态及 /etc/fstab 只读语法校验。
# 约束：只读检查，不使用 sudo，不修改磁盘或挂载配置。

set -u

DISK_WARN=80
INODE_WARN=80
WARN_COUNT=0

echo "=== M2 磁盘与挂载巡检 ==="
echo "时间：$(date '+%Y-%m-%d %H:%M:%S')"
echo "主机：$(hostname 2>/dev/null)  用户：$(id -un)"
echo ""

# 1. 根分区容量使用率（去掉末尾 % 的纯数字）
# TODO: 用 df -P / 配合 awk 提取第 2 行第 5 列，并去掉末尾 %，赋值给 ROOT_DISK_USE
# 提示：awk 'NR==2 {gsub(/%/, "", $5); print $5}'
ROOT_DISK_USE="df -P | awk 'NR==2 {gsub(/%/, "", $5); print $5}'"



if [[ "$ROOT_DISK_USE" =~ ^[0-9]+$ ]]; then
  echo "ROOT_DISK_USE=${ROOT_DISK_USE}%"
  if [ "$ROOT_DISK_USE" -ge "$DISK_WARN" ]; then
    echo "WARN: 根分区容量使用率达到 ${ROOT_DISK_USE}%（阈值 ${DISK_WARN}%）"
    WARN_COUNT=$((WARN_COUNT + 1))
  else
    echo "PASS: 根分区容量正常（${ROOT_DISK_USE}% < ${DISK_WARN}%）"
  fi
else
  echo "ROOT_DISK_USE=UNKNOWN"
  echo "WARN: 未能提取根分区容量使用率，请检查 TODO 1"
  WARN_COUNT=$((WARN_COUNT + 1))
fi

# 2. 根分区 inode 使用率（去掉末尾 % 的纯数字）
# TODO: 用 df -Pi / 配合 awk 提取第 2 行第 5 列，并去掉末尾 %，赋值给 ROOT_INODE_USE
ROOT_INODE_USE="df -Pi | awk 'NR==2 {gsub(/%/, "", $5); print $5}'"

if [[ "$ROOT_INODE_USE" =~ ^[0-9]+$ ]]; then
  echo "ROOT_INODE_USE=${ROOT_INODE_USE}%"
  if [ "$ROOT_INODE_USE" -ge "$INODE_WARN" ]; then
    echo "WARN: 根分区 inode 使用率达到 ${ROOT_INODE_USE}%（阈值 ${INODE_WARN}%）"
    WARN_COUNT=$((WARN_COUNT + 1))
  else
    echo "PASS: 根分区 inode 正常（${ROOT_INODE_USE}% < ${INODE_WARN}%）"
  fi
else
  echo "ROOT_INODE_USE=UNKNOWN"
  echo "WARN: 未能提取根分区 inode 使用率，请检查 TODO 2"
  WARN_COUNT=$((WARN_COUNT + 1))
fi

# 3. Swap 状态检查
SWAP_LINE="$(swapon --show --noheadings 2>/dev/null | head -n 1)"
if [ -n "$SWAP_LINE" ]; then
  echo "SWAP_ACTIVE=yes (${SWAP_LINE})"
  echo "PASS: Swap 已启用"
else
  echo "SWAP_ACTIVE=no"
  echo "WARN: 未检测到已启用的 Swap"
  WARN_COUNT=$((WARN_COUNT + 1))
fi

# 4. /etc/fstab 只读语法校验
VERIFY_OUT="$(findmnt --verify 2>&1)"
VERIFY_RC=$?
if [ "$VERIFY_RC" -eq 0 ] && printf '%s\n' "$VERIFY_OUT" | grep -q '0 errors'; then
  echo "FSTAB_VERIFY=PASS"
  echo "PASS: findmnt --verify 无语法错误"
else
  echo "FSTAB_VERIFY=FAIL"
  echo "WARN: findmnt --verify 返回异常（退出码 ${VERIFY_RC}）"
  WARN_COUNT=$((WARN_COUNT + 1))
fi

echo ""
echo "检查结束：告警数 ${WARN_COUNT}"
if [ "$WARN_COUNT" -gt 0 ]; then
  exit 1
fi
exit 0
