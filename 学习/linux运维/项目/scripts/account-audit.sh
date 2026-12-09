#!/usr/bin/env bash
# account-audit.sh：账号与 sudo 基线只读检查
#
# 用途：确认运维账号只拿到了该有的组和 sudo 权限，没有多余的全权。
# 用法：bash account-audit.sh [目标账号]      （默认检查 opsdeploy）
# 说明：只读，不加 sudo、不修改任何东西。普通用户读不到的内容标 INFO 跳过。
# 退出码：0 = 全部符合预期；1 = 有 WARN 需要人工确认。

TARGET="${1:-opsdeploy}"
TOTAL=0
WARN_N=0

ok()   { TOTAL=$((TOTAL + 1)); printf 'OK   %-28s %s\n' "$1" "$2"; }
warn() { TOTAL=$((TOTAL + 1)); WARN_N=$((WARN_N + 1)); printf 'WARN %-28s %s\n' "$1" "$2"; }
info() { printf 'INFO %-28s %s\n' "$1" "$2"; }
mode_of() { stat -c '%a' "$1" 2>/dev/null; }

printf '== 账号与 sudo 基线检查：%s ==\n' "$(date '+%Y-%m-%d %H:%M:%S')"
printf '主机：%-24s 执行用户：%s   系统：%s\n\n' "$(hostname 2>/dev/null)" "$(id -un)" "$(uname -s)"

# 1. 目标账号是否存在
pw="$(getent passwd "$TARGET" 2>/dev/null)"
if [ -n "$pw" ]; then
  uid="$(printf '%s\n' "$pw" | cut -d: -f3)"
  gid="$(printf '%s\n' "$pw" | cut -d: -f4)"
  home="$(printf '%s\n' "$pw" | cut -d: -f6)"
  loginsh="$(printf '%s\n' "$pw" | cut -d: -f7)"
  gname="$(getent group "$gid" 2>/dev/null | cut -d: -f1)"
  ok "账号 $TARGET" "存在 uid=$uid 主组=${gname:-$gid} shell=$loginsh"
else
  warn "账号 $TARGET" "不存在（先完成实操任务 1）"
  home=""
fi

# 2. 组与最小权限
if [ -n "$pw" ]; then
  groups="$(id -nG "$TARGET" 2>/dev/null)"
  ok "账号所属组" "$groups"
  case " $groups " in
    *" sudo "*) warn "sudo 全权" "$TARGET 在 sudo 组，等于全部 root 权限" ;;
    *)          ok   "sudo 全权" "$TARGET 不在 sudo 组（最小权限）" ;;
  esac
  case " $groups " in
    *" ops "*) ok "运维组 ops" "已加入" ;;
    *)         warn "运维组 ops" "不在 ops 组（应为主组）" ;;
  esac
  case " $groups " in
    *" adm "*) ok "日志组 adm" "已加入，可读 /var/log 下 adm 组的日志" ;;
    *)         warn "日志组 adm" "不在 adm 组（按需决定是否加入）" ;;
  esac
fi

# 3. 家目录权限：其他人有权限时提示
if [ -n "$home" ] && [ -d "$home" ]; then
  hm="$(mode_of "$home")"
  hown="$(stat -c '%U:%G' "$home" 2>/dev/null)"
  case "$hm" in
    *[1-7]) warn "家目录权限" "$home $hm $hown（其他人也能进入/读取）" ;;
    *)      ok   "家目录权限" "$home $hm $hown" ;;
  esac
fi

# 4. sudo 片段是否存在（目录 /etc/sudoers.d 可列，片段本身普通用户读不到）
frag="/etc/sudoers.d/$TARGET"
if [ -e "$frag" ]; then
  ok "sudo 片段" "$frag 存在"
  if [ -r "$frag" ]; then
    info "片段内容" "$(grep -v '^[[:space:]]*#' "$frag" 2>/dev/null | tr '\n' ' ')"
  else
    info "片段内容" "普通用户不可读；用 sudo visudo -c -f $frag 校验"
  fi
else
  warn "sudo 片段" "$frag 不存在"
fi

# 5. /etc/sudoers 本身的权限（0440 root:root 为正常）
if [ -e /etc/sudoers ]; then
  ok "/etc/sudoers 权限" "$(mode_of /etc/sudoers) $(stat -c '%U:%G' /etc/sudoers 2>/dev/null)"
else
  warn "/etc/sudoers" "不存在"
fi

# 6. sudo 组成员（能看到谁拥有完整 root 权限）
sudo_members="$(getent group sudo 2>/dev/null | cut -d: -f4)"
if [ -n "$sudo_members" ]; then
  info "sudo 组成员" "$sudo_members"
else
  info "sudo 组成员" "（空）"
fi

# 7. 能登录 shell 的账号：多余的登录入口就是多余的风险面
login_users="$(awk -F: '$7 !~ /(nologin|false|sync|shutdown|halt)$/ {print $1}' /etc/passwd 2>/dev/null | tr '\n' ' ')"
n="$(printf '%s' "$login_users" | wc -w | tr -d ' ')"
ok "可登录 shell 的账号" "$n 个：$login_users"

# 8. 空密码账号需要读 /etc/shadow，普通用户读不到，只提示不检查
info "空密码账号" "跳过：/etc/shadow 普通用户不可读，需要 root 自查"

printf '\n== 检查结束：共检查 %d 项，%d 项需要人工确认 ==\n' "$TOTAL" "$WARN_N"
if [ "$WARN_N" -eq 0 ]; then
  echo "退出码 0：账号与 sudo 基线符合预期。"
  exit 0
else
  echo "退出码 1：有 $WARN_N 项需要人工确认，按上面的 WARN 逐项核对。"
  exit 1
fi
