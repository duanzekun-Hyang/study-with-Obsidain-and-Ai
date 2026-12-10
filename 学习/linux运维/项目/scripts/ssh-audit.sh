#!/usr/bin/env bash
# ssh-audit.sh：SSH 登录面基线只读检查
#
# 用途：一次看清「谁能用什么方式登录这台机器」，以及钥匙和配置有没有明显风险。
# 用法：bash ssh-audit.sh            （以要检查的账号身份运行，不要 sudo）
# 说明：只读，不修改任何东西。普通用户读不到的日志标 INFO 跳过，不算失败。
# 退出码：0 = 全部符合预期；1 = 有 WARN 需要人工确认。

TOTAL=0
WARN_N=0
ME="$(id -un)"
MYHOME="$HOME"
MY_UID="$(id -u)"

ok()   { TOTAL=$((TOTAL + 1)); printf 'OK   %-26s %s\n' "$1" "$2"; }
warn() { TOTAL=$((TOTAL + 1)); WARN_N=$((WARN_N + 1)); printf 'WARN %-26s %s\n' "$1" "$2"; }
info() { printf 'INFO %-26s %s\n' "$1" "$2"; }
mode_of() { stat -c '%a' "$1" 2>/dev/null; }

# 组/其他人是否有写权限：mode 的八进制里第 2 位是组、第 1 位是其他人
has_group_write() { local m=$1 w=$((0$m)); [ $(( (w >> 3) & 2 )) -ne 0 ]; }
has_other_write() { local m=$1 w=$((0$m)); [ $(( w & 2 )) -ne 0 ]; }

# 取 sshd 的生效值：Ubuntu 的 Include 在 sshd_config 顶部，所以片段先读、主配置后读，
# 第一个出现的值胜出（sshd_config(5)：for each keyword, the first obtained value will be used）。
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

printf '== SSH 登录面基线检查：%s ==\n' "$(date '+%Y-%m-%d %H:%M:%S')"
printf '主机：%-24s 执行用户：%s   系统：%s\n\n' "$(hostname 2>/dev/null)" "$ME" "$(uname -s)"

if [ "$MY_UID" -eq 0 ]; then
  warn "执行身份" "以 root 运行，下面检查的是 root 的钥匙；应换成练习用户再跑"
else
  info "执行身份" "$ME (uid $MY_UID)，家目录 $MYHOME"
fi

# 1. 家目录：组/其他人可写时，sshd 的 StrictModes 会拒绝密钥登录
if [ -d "$MYHOME" ]; then
  hm="$(mode_of "$MYHOME")"
  if has_group_write "$hm" || has_other_write "$hm"; then
    warn "家目录权限" "$MYHOME $hm：组或其他人可写，StrictModes 会拒绝密钥登录"
  else
    ok "家目录权限" "$MYHOME $hm（组/其他人不可写）"
  fi
fi

# 2. ~/.ssh 目录
SSH_DIR="$MYHOME/.ssh"
AK="$SSH_DIR/authorized_keys"
if [ -d "$SSH_DIR" ]; then
  sm="$(mode_of "$SSH_DIR")"
  if has_group_write "$sm" || has_other_write "$sm"; then
    warn "~/.ssh 权限" "$SSH_DIR $sm：组或个人可写，StrictModes 会拒绝"
  elif [ "$sm" = "700" ]; then
    ok "~/.ssh 权限" "$sm $(stat -c '%U:%G' "$SSH_DIR" 2>/dev/null)（标准值）"
  else
    ok "~/.ssh 权限" "$sm（组/其他人不可写；标准值是 700）"
  fi
else
  warn "~/.ssh 目录" "不存在：还没有放公钥，密钥登录不可用"
fi

# 3. authorized_keys：权限、属主
if [ -f "$AK" ]; then
  am="$(mode_of "$AK")"
  aown_uid="$(stat -c '%u' "$AK" 2>/dev/null)"
  aown="$(stat -c '%U:%G' "$AK" 2>/dev/null)"
  if has_group_write "$am" || has_other_write "$am"; then
    warn "authorized_keys 权限" "$am $aown：组或其他人可写，别人能塞自己的钥匙"
  elif [ "$am" = "600" ]; then
    ok "authorized_keys 权限" "$am $aown（标准值）"
  else
    ok "authorized_keys 权限" "$am $aown（不可写；标准值是 600）"
  fi
  if [ "$aown_uid" = "$MY_UID" ] || [ "$aown_uid" = "0" ]; then
    ok "authorized_keys 属主" "$aown（本人或 root，sshd 接受）"
  else
    warn "authorized_keys 属主" "$aown：属主不是本人也不是 root，StrictModes 会拒绝"
  fi
else
  warn "authorized_keys" "$AK 不存在：只能靠密码或其它认证方式登录"
fi

# 4. 清点授权公钥：数量、类型
if [ -f "$AK" ]; then
  n="$(grep -cvE '^[[:space:]]*(#|$)' "$AK" 2>/dev/null)"
  n="${n:-0}"
  if [ "$n" -eq 0 ]; then
    warn "授权公钥数量" "0 把（空文件或全是注释）"
  else
    types="$(awk '{
        for (i = 1; i <= NF; i++)
          if ($i ~ /^(ssh-ed25519|ssh-rsa|ssh-dss|ecdsa-sha2-|sk-ssh-|sk-ecdsa-|ssh-mldsa)/) { print $i; break }
      }' "$AK" 2>/dev/null | sort | uniq -c | awk '{printf "%s×%s ", $2, $1}')"
    ok "授权公钥数量" "$n 把：$types"
  fi
  if grep -vE '^[[:space:]]*#' "$AK" 2>/dev/null | grep -qE '(^|[[:space:]])ssh-rsa([[:space:]]|$)'; then
    warn "旧式 ssh-rsa 公钥" "存在 RSA 公钥；密钥本身可用（rsa-sha2），但 SHA-1 签名默认禁用，老设备可能连不上"
  else
    ok "公钥类型" "没有 ssh-rsa 类型的老钥匙"
  fi
fi

# 5. 服务器主机密钥（客户端第一次连接时确认的就是它）
HK="/etc/ssh/ssh_host_ed25519_key.pub"
if [ -r "$HK" ]; then
  ok "主机密钥指纹" "$(ssh-keygen -lf "$HK" 2>/dev/null | awk '{print $2" "$NF}')"
else
  info "主机密钥指纹" "$HK 不可读，跳过；用 sudo ssh-keygen -lf $HK 自查"
fi

# 6. 三个关键开关
prl="$(conf_val PermitRootLogin)"; prl="${prl:-prohibit-password}"
case "$prl" in
  no) ok "PermitRootLogin" "$prl（不允许 root 远程登录）" ;;
  prohibit-password|without-password) ok "PermitRootLogin" "$prl（root 只能用密钥）" ;;
  yes) warn "PermitRootLogin" "$prl：root 可以用密码直接登录，暴力破解的目标" ;;
  *) warn "PermitRootLogin" "$prl：不是常见取值，确认写法" ;;
esac

pwa="$(conf_val PasswordAuthentication)"; pwa="${pwa:-yes}"
case "$pwa" in
  yes) warn "PasswordAuthentication" "yes：允许密码登录，可被暴力破解；改 no 之前先确认密钥能登录" ;;
  no) ok "PasswordAuthentication" "no（只允许密钥等非密码方式）" ;;
  *) warn "PasswordAuthentication" "$pwa：不是 yes/no，确认写法" ;;
esac

pka="$(conf_val PubkeyAuthentication)"; pka="${pka:-yes}"
case "$pka" in
  yes) ok "PubkeyAuthentication" "yes（密钥登录开启）" ;;
  no) warn "PubkeyAuthentication" "no：密钥登录被关闭，可能把自己挡在门外" ;;
  *) warn "PubkeyAuthentication" "$pka：不是 yes/no，确认写法" ;;
esac

# 7. 22 端口是否在监听（配合云安全组一起看）
if ss -tln 2>/dev/null | grep -qE ':22[[:space:]]'; then
  ok "22 端口监听" "$(ss -tln 2>/dev/null | grep -E ':22[[:space:]]' | awk '{print $4}' | tr '\n' ' ')"
else
  warn "22 端口监听" "没看到 22 在监听：可能改过端口、sshd 没起，或只用 socket 激活"
fi

# 8. 认证日志能不能看：看不到时只提示，不算失败
if [ -r /var/log/auth.log ]; then
  info "认证日志" "/var/log/auth.log 可读"
elif id -nG 2>/dev/null | grep -qwE 'adm|systemd-journal'; then
  info "认证日志" "用 journalctl -u ssh 查（在 adm/systemd-journal 组里）"
else
  info "认证日志" "当前用户看不到 sshd 日志；需要 adm/systemd-journal 组或 sudo 才能查"
fi

printf '\n== 检查结束：共检查 %d 项，%d 项需要人工确认 ==\n' "$TOTAL" "$WARN_N"
if [ "$WARN_N" -eq 0 ]; then
  echo "退出码 0：SSH 登录面符合预期。"
  exit 0
else
  echo "退出码 1：有 $WARN_N 项需要人工确认，按上面的 WARN 逐项核对。"
  exit 1
fi
