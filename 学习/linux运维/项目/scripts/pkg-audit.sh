#!/usr/bin/env bash
# M2 软件源与核心包只读巡检脚本（第 09 课项目产物）
set -u

WARN_COUNT=0
echo "=== M2 软件包与软件源巡检 ==="
echo "时间：$(date '+%Y-%m-%d %H:%M:%S')"

if [ -f /etc/apt/sources.list.d/ubuntu.sources ]; then
  echo "SOURCE_FORMAT=deb822"
else
  echo "SOURCE_FORMAT=legacy"
  WARN_COUNT=$((WARN_COUNT + 1))
fi

# TODO: 用 dpkg -S /usr/bin/ss 配合 awk -F: '{print $1}' 提取归属包名赋给 SS_PKG
SS_PKG=""

# TODO: 用 grep -m1 '^URIs:' /etc/apt/sources.list.d/ubuntu.sources 配合 awk '{print $2}' 提取主源地址赋给 PRIMARY_URI
PRIMARY_URI=""

echo "SS_PKG=${SS_PKG:-UNKNOWN}"
echo "PRIMARY_URI=${PRIMARY_URI:-UNKNOWN}"
[ -z "$SS_PKG" ] && WARN_COUNT=$((WARN_COUNT + 1))
[ -z "$PRIMARY_URI" ] && WARN_COUNT=$((WARN_COUNT + 1))

NGINX_VER="$(dpkg-query -W -f='${Version}' nginx 2>/dev/null || echo 'NOT_INSTALLED')"
echo "NGINX_VER=${NGINX_VER}"

echo ""
echo "检查结束：告警数 ${WARN_COUNT}"
exit 0
