#!/usr/bin/env bash
# perm-audit.sh —— 服务器关键文件权限基线检查（只读）
#
# 用法：bash perm-audit.sh
# 输出：每个检查目标一行 OK 或 WARN；有 WARN 时退出码为 1，全部正常为 0。
# 说明：只用 stat 读取权限和属主，不修改任何文件，不需要 root。
# 本脚本属于 M1「上线与加固」的产物，对应第 03 课。
# 注意：脚本要整段复制；末尾的「检查结束」一行是完整性标志，缺了就是没复制全。

set -u

# 每个目标一行：路径 期望权限 期望属主:属组
TARGETS='
/etc/passwd 644 root:root
/etc/shadow 640 root:shadow
/etc/group 644 root:root
/etc/hosts 644 root:root
/tmp 1777 root:root
'

warn=0
checked=0
echo "== 权限基线检查：$(date '+%Y-%m-%d %H:%M:%S') =="
echo "主机：$(hostname)   执行用户：$(whoami)"
echo

while read -r path want_mode want_owner; do
  [ -z "$path" ] && continue
  checked=$((checked + 1))
  if [ ! -e "$path" ]; then
    printf 'WARN %-28s %s\n' "$path" "文件不存在（期望 $want_mode $want_owner）"
    warn=$((warn + 1))
    continue
  fi
  mode=$(stat -c '%a' "$path" 2>/dev/null)
  owner=$(stat -c '%U:%G' "$path" 2>/dev/null)
  if [ "$mode" = "$want_mode" ] && [ "$owner" = "$want_owner" ]; then
    printf 'OK   %-28s %s %s\n' "$path" "$mode" "$owner"
  else
    printf 'WARN %-28s %s %s（期望 %s %s）\n' "$path" "$mode" "$owner" "$want_mode" "$want_owner"
    warn=$((warn + 1))
  fi
done <<EOF
$TARGETS
EOF

echo
echo "== 检查结束：共检查 $checked 项，$warn 项需要人工确认 =="
if [ "$warn" -eq 0 ]; then
  echo "退出码 0：全部符合基线。"
  exit 0
else
  echo "退出码 1：有 WARN 需要人工确认（这是检查结果，不是脚本出错）。"
  exit 1
fi
