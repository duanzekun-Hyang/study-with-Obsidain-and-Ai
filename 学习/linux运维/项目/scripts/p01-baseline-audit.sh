#!/usr/bin/env bash
# p01-baseline-audit.sh：M1（P01）服务器基线加固综合只读检查
#
# 用途：一次核对 M1 基线的四大块——关键权限、运维账号与 sudo、SSH 加固开关、监听端口与既有服务保护。
# 用法：bash p01-baseline-audit.sh      （以普通运维用户身份运行，不要 sudo）
# 说明：只读，不修改任何东西。退出码：0 = 全部合规；1 = 有 WARN 需要人工确认。

TOTAL=0
WARN_N=0
ME="$(id -un)"
MYHOME="$HOME"

ok()   { TOTAL=$((TOTAL + 1)); printf 'OK   %-28s %s\n' "$1" "$2"; }
warn() { TOTAL=$((TOTAL + 1)); WARN_N=$((WARN_N + 1)); printf 'WARN %-28s %s\n' "$1" "$2"; }
info() { printf 'INFO %-28s %s\n' "$1" "$2"; }
mode_of() { stat -c '%a' "$1" 2>/dev/null; }

# 按 OpenSSH「第一匹配胜出」规则读取生效值：sshd_config.d/*.conf（字典序）优先于 sshd_config
conf_val() {
  local k="$1" f v
  for f in /etc/ssh/sshd_config.d/*.conf /etc/ssh/sshd_config; do
    [ -f "$f" ] || continue
    v="$(awk -v k="$k" '
      { sub(/\r$/, "") }
      /^[[:space:]]*#/ { next }
      NF >= 2 && tolower($1) == tolower(k) { print $2; exit }
    ' "$f" 2>/dev/null)"
    if [ -n "$v" ]; then printf '%s' "$v"; return 0; fi
  done
  return 1
}

printf '== P01 服务器基线综合检查：%s ==\n' "$(date '+%Y-%m-%d %H:%M:%S')"
printf '主机：%-24s 执行用户：%s   系统：%s\n\n' "$(hostname 2>/dev/null)" "$ME" "$(uname -s)"

# ---- 一、关键文件与 SSH 目录权限 ----
sm="$(mode_of /etc/shadow)"
if [ "$sm" = "640" ] || [ "$sm" = "600" ] || [ "$sm" = "0" ]; then
  ok "/etc/shadow 权限" "$sm（符合基线）"
else
  warn "/etc/shadow 权限" "${sm:-未知}：期望 640 或 600"
fi

if [ "$(mode_of "$MYHOME/.ssh")" = "700" ]; then
  ok "~/.ssh 权限" "700（标准值）"
else
  warn "~/.ssh 权限" "$(mode_of "$MYHOME/.ssh")：期望 700"
fi

if [ "$(mode_of "$MYHOME/.ssh/authorized_keys")" = "600" ]; then
  ok "authorized_keys 权限" "600（标准值）"
else
  warn "authorized_keys 权限" "$(mode_of "$MYHOME/.ssh/authorized_keys")：期望 600"
fi

# ---- 二、运维账号与最小权限 sudo ----
if id opsdeploy >/dev/null 2>&1; then
  og="$(id -nG opsdeploy 2>/dev/null)"
  if printf '%s\n' "$og" | grep -qw 'ops' && printf '%s\n' "$og" | grep -qw 'adm'; then
    ok "opsdeploy 账号与组" "$og"
  else
    warn "opsdeploy 账号与组" "当前组：$og（缺少 ops 或 adm）"
  fi
else
  warn "opsdeploy 账号与组" "账号不存在"
fi

if [ -e /etc/sudoers.d/opsdeploy ]; then
  ok "sudoers 片段" "/etc/sudoers.d/opsdeploy 存在（具体规则用 sudo -l -U opsdeploy 复核）"
else
  warn "sudoers 片段" "/etc/sudoers.d/opsdeploy 不存在"
fi

# ---- 三、SSH 加固基线（P01 核心）----
prl="$(conf_val PermitRootLogin | tr 'A-Z' 'a-z')"; prl="${prl:-prohibit-password}"
if [ "$prl" = "no" ]; then
  ok "PermitRootLogin" "no（已禁用 root 远程登录）"
else
  warn "PermitRootLogin" "$prl：P01 基线要求为 no"
fi

pwa="$(conf_val PasswordAuthentication | tr 'A-Z' 'a-z')"; pwa="${pwa:-yes}"
if [ "$pwa" = "no" ]; then
  ok "PasswordAuthentication" "no（已禁用密码登录）"
else
  warn "PasswordAuthentication" "$pwa：P01 基线要求为 no"
fi

pka="$(conf_val PubkeyAuthentication | tr 'A-Z' 'a-z')"; pka="${pka:-yes}"
if [ "$pka" = "yes" ]; then
  ok "PubkeyAuthentication" "yes（密钥登录保持开启）"
else
  warn "PubkeyAuthentication" "$pka：应为 yes，避免锁死登录"
fi

# TODO 1：仿照上面的写法，用 conf_val 读取 KbdInteractiveAuthentication（转小写，默认值 yes），
#         为 no 时调用 ok，否则调用 warn。补全后删掉下面这行占位 warn。
pwa="$(conf_val KbdInteractiveAuthentication | tr 'A-Z' 'a-z')"; pwa="${pwa:-yes}"
if [ "$pwa" = "no" ]; then
  ok "KbdInteractiveAuthentication" "no（已禁用密码登录）"
else
  warn "KbdInteractiveAuthentication" "$pwa：P01 基线要求为 no"
fi

# ---- 四、监听端口与既有服务保护 ----
if ss -tln 2>/dev/null | grep -qE ':22[[:space:]]'; then
  ok "SSH 22 端口" "正在监听"
else
  warn "SSH 22 端口" "未监听，检查 ssh.service / ssh.socket"
fi

if ss -tln 2>/dev/null | grep -qE ':80[[:space:]]'; then
  ok "既有服务 Apache (80)" "仍在监听（未被误停）"
else
  warn "既有服务 Apache (80)" "未监听，检查是否被误操作停止"
fi

# TODO 2：仿照上面 Apache (80) 的写法，检查 127.0.0.1:8080（既有 Nginx 服务）是否仍在监听，
#         监听时调用 ok "既有服务 Nginx (8080)" "..."，否则调用 warn。补全后删掉下面这行占位 warn。
if ss -tln 2>/dev/null | grep -qE ':8080[[:space:]]'; then
  ok "既有服务 Nginx (8080)" "仍在监听（未被误停）"
else
  warn "既有服务 Nginx (8080)" "未监听，检查是否被误操作停止"
fi

info "端口全览提示" "完整监听列表请对照 ~/practice/06/ports-baseline.txt"

printf '\n== 检查结束：共检查 %d 项，%d 项需要人工确认 ==\n' "$TOTAL" "$WARN_N"
if [ "$WARN_N" -eq 0 ]; then
  echo "退出码 0：P01 服务器基线全部符合预期。"
  exit 0
else
  echo "退出码 1：有 $WARN_N 项需要人工确认，请按上面的 WARN 逐项核对。"
  exit 1
fi
