#!/usr/bin/env bash
# 第 05 课自动验收脚本（只读）
# 检查：新密钥与 authorized_keys、ssh 客户端配置证据、sshd 基线记录、项目脚本 ssh-audit.sh 及输出。
# 不修改、不删除、不安装任何东西，不使用 sudo。
# 用法：bash -s -- <结果文件夹> < 05-check.sh

RESULT_DIR="$1"
BASE="$HOME/practice/05"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0
TOTAL=0
MD=""

# 验收可能以 root 运行，而练习在普通用户家目录：自动找 /home/*/practice/05
if [ ! -d "$BASE" ]; then
  for d in /home/*/practice/05; do
    if [ -d "$d" ]; then BASE="$d"; break; fi
  done
fi
PROJ="$(dirname "$BASE")/project/scripts"
USERHOME="$(dirname "$(dirname "$BASE")")"

# 取 sshd 的生效值：片段先读、主配置后读，第一个出现的值胜出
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

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)，系统 $(uname -s)"
echo "检查目录：$BASE"
echo "项目脚本：$PROJ"
if [ "$(uname -s)" != "Linux" ]; then
  echo "⚠️  当前不是 Linux 系统，结果没有意义。请在练习服务器上运行本脚本。"
fi
if [ -z "$RESULT_DIR" ]; then
  echo "⚠️  没有指定结果文件夹，例如：bash -s -- ~/验收结果"
elif [ ! -d "$RESULT_DIR" ]; then
  echo "⚠️  结果文件夹 $RESULT_DIR 不存在，结果无法写入。"
fi
echo ""

finish() {
  echo ""
  echo "通过 $PASS / $TOTAL"
  if [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ]; then
    {
      echo "# 第 05 课验收结果"
      echo ""
      echo "- 时间：$NOW"
      echo "- 通过：$PASS / $TOTAL"
      echo ""
      printf '%s' "$MD"
      echo ""
      echo "> 本脚本只检查练习服务器上的钥匙权限、\`~/practice/05/\` 下的记录和 \`~/practice/project/scripts/ssh-audit.sh\`。"
      echo "> 从 Windows 免密登录这件事，脚本看不到，只验证你保存下来的 \`ssh-client.txt\`；请确认那份内容来自真实的 \`ssh -G ops\` 与 \`ssh ops whoami\`。"
      echo "> Obsidian 库里的 \`项目/scripts/ssh-audit.sh\` 和 \`项目/里程碑/M1-基线加固.md\` 请自己确认已保存。"
    } > "$RESULT_DIR/05-验收结果.md"
    echo "结果已写入：$RESULT_DIR/05-验收结果.md"
  else
    echo "未指定有效的结果文件夹，结果没有写入文件。用法：bash -s -- <结果文件夹>"
  fi
}

add_result() {
  TOTAL=$((TOTAL + 1))
  if [ "$2" -eq 0 ]; then
    PASS=$((PASS + 1))
    echo "✅ $1"
    MD="${MD}- ✅ $1"$'\n'
  else
    echo "❌ $1"
    echo "   提示：$3"
    MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'
  fi
}

# 前置条件
if [ ! -d "$BASE" ]; then
  echo "⚠️  前置条件不满足：$BASE 不存在。请先在服务器上完成第 05 课的实操任务，然后重新运行验收。"
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，本次没有检查任何任务。"$'\n'
  finish
  exit 0
fi
for cmd in ssh-keygen stat grep awk ss; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "⚠️  缺少命令：$cmd，无法检查。请先确认基础工具可用。"
  fi
done
if [ ! -r /etc/ssh/sshd_config ]; then
  echo "⚠️  /etc/ssh/sshd_config 不可读，无法核对 sshd 基线记录。"
fi

USER_NAME="$(stat -c '%U' "$USERHOME" 2>/dev/null)"
USER_UID="$(stat -c '%u' "$USERHOME" 2>/dev/null)"
SSH_DIR="$USERHOME/.ssh"
AK="$SSH_DIR/authorized_keys"

# 任务 1：新密钥进了 authorized_keys，权限正确，指纹记录与服务器一致
r=1
if [ -d "$SSH_DIR" ] && [ -f "$AK" ]; then
  dm="$(stat -c '%a' "$SSH_DIR" 2>/dev/null)"
  am="$(stat -c '%a' "$AK" 2>/dev/null)"
  aown_uid="$(stat -c '%u' "$AK" 2>/dev/null)"
  # 公钥行的第一个字段可能是选项、也可能是类型，所以按字段找类型，别按「行首固定格式」匹配
  n_ed="$(awk '!/^[[:space:]]*#/ { for (i = 1; i <= NF; i++) if ($i == "ssh-ed25519") { c++; break } } END { print c + 0 }' "$AK" 2>/dev/null)"
  practice_key="$(awk '!/^[[:space:]]*#/ && tolower($0) ~ /practice/ { for (i = 1; i <= NF; i++) if ($i == "ssh-ed25519") { print; exit } }' "$AK" 2>/dev/null)"
  if [ "$dm" = "700" ] && [ "$am" = "600" ] && [ "$aown_uid" = "$USER_UID" ] \
     && [ "${n_ed:-0}" -ge 2 ] && [ -n "$practice_key" ]; then
    r=0
  fi
fi
if [ -f "$BASE/key-fingerprint.txt" ]; then
  live_fp="$(ssh-keygen -lf "$AK" 2>/dev/null | awk '{print $2}')"
  cnt=0
  bad=0
  for tok in $(grep -oE 'SHA256:[A-Za-z0-9+/=]+' "$BASE/key-fingerprint.txt" 2>/dev/null); do
    cnt=$((cnt + 1))
    printf '%s\n' "$live_fp" | grep -qxF "$tok" || bad=1
  done
  [ "$cnt" -ge 2 ] && [ "$bad" -eq 0 ] || r=1
else
  r=1
fi
add_result "任务1：~/.ssh 为 700、authorized_keys 为 600 且属主是自己；里面有 2 把以上 ed25519 公钥（含 practice 那把）；key-fingerprint.txt 记录的指纹都能在 authorized_keys 里找到" $r \
  "核对四件事：①stat -c '%a %U:%G' ~/.ssh ~/.ssh/authorized_keys 应是 700 和 600，属主是你；②ssh-keygen -lf ~/.ssh/authorized_keys 应列出两把 ed25519（旧钥匙 + practice 那把）；③新公钥是不是真的追加进去了（grep practice ~/.ssh/authorized_keys）；④key-fingerprint.txt 里的每个 SHA256 指纹都必须出现在 ssh-keygen -lf 的输出里——别手抄错一位。"

# 任务 2：Windows 侧 ssh 配置与免密登录的证据
r=1
CL="$BASE/ssh-client.txt"
if [ -f "$CL" ]; then
  norm="$(sed -e 's/\r$//' -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' "$CL")"
  r=0
  printf '%s\n' "$norm" | grep -qiE '^hostname[[:space:]]+[0-9]{1,3}(\.[0-9]{1,3}){3}$' || r=1
  printf '%s\n' "$norm" | grep -qiE "^user[[:space:]]+${USER_NAME}\$" || r=1
  printf '%s\n' "$norm" | grep -qiE '^identitiesonly[[:space:]]+yes$' || r=1
  printf '%s\n' "$norm" | grep -qiE '^identityfile[[:space:]]+.*id_ed25519_practice$' || r=1
  printf '%s\n' "$norm" | grep -qxF "$USER_NAME" || r=1
fi
add_result "任务2：ssh-client.txt 含 ssh -G ops 的 hostname、user、identitiesonly yes、identityfile …/id_ed25519_practice，以及 ssh ops whoami 输出的 $USER_NAME" $r \
  "在 PowerShell 里执行 ssh -G ops 后，把 hostname/user/identityfile/identitiesonly 这几行原样贴进 ~/practice/05/ssh-client.txt，再把 ssh ops whoami 的输出（单独一行用户名）贴在后面。别只贴命令、不贴输出；也别手写主机名。"

# 任务 3：sshd 基线记录，记录值必须和本机实际一致
r=1
REC="$BASE/sshd-baseline.txt"
if [ -f "$REC" ]; then
  rec="$(sed -e 's/\r$//' -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' "$REC")"
  rec_val() {
    printf '%s\n' "$rec" | awk -F= -v k="$1" 'tolower($1) == tolower(k) { print $2; exit }'
  }
  live_prl="$(conf_val PermitRootLogin)"; live_prl="${live_prl:-prohibit-password}"
  live_pwa="$(conf_val PasswordAuthentication)"; live_pwa="${live_pwa:-yes}"
  live_pka="$(conf_val PubkeyAuthentication)"; live_pka="${live_pka:-yes}"
  live_port="$(conf_val Port)"; live_port="${live_port:-22}"
  live_fp="$(ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub 2>/dev/null | awk '{print $2}')"
  rec_prl="$(rec_val PermitRootLogin | tr 'A-Z' 'a-z')"
  rec_pwa="$(rec_val PasswordAuthentication | tr 'A-Z' 'a-z')"
  rec_pka="$(rec_val PubkeyAuthentication | tr 'A-Z' 'a-z')"
  rec_port="$(rec_val Port | tr -d '[:space:]')"
  rec_fp="$(rec_val HostKeyFingerprint | tr -d '[:space:]')"
  r=0
  [ "$rec_prl" = "$(printf '%s' "$live_prl" | tr 'A-Z' 'a-z')" ] || r=1
  [ "$rec_pwa" = "$(printf '%s' "$live_pwa" | tr 'A-Z' 'a-z')" ] || r=1
  [ "$rec_pka" = "$(printf '%s' "$live_pka" | tr 'A-Z' 'a-z')" ] || r=1
  [ "$rec_port" = "$live_port" ] || r=1
  [ -n "$rec_fp" ] && [ "$rec_fp" = "$live_fp" ] || r=1
  printf '%s\n' "$rec" | grep -qE '^#[[:space:]]*风险' || r=1
  printf '%s\n' "$rec" | awk '/^#.*风险/ { if (length($0) >= 12) f = 1 } END { exit !f }' || r=1
  ss -tln 2>/dev/null | grep -qE ':22[[:space:]]' || r=1
fi
add_result "任务3：sshd-baseline.txt 里 PermitRootLogin/PasswordAuthentication/PubkeyAuthentication/Port/HostKeyFingerprint 与本机实际一致，含一行你自己的风险说明" $r \
  "记录要来自这台机器：PermitRootLogin、PasswordAuthentication、PubkeyAuthentication 从 /etc/ssh/sshd_config（和 sshd_config.d/ 片段）里读；Port 看实际监听（ss -tln），不一定是 sshd_config 里的一行；HostKeyFingerprint 用 ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub 取。另起一行写 # 风险：……（你自己的话，至少十来个字）。"

# 任务 4：项目脚本与运行输出
r=1
SCRIPT="$PROJ/ssh-audit.sh"
OUT="$BASE/ssh-audit.out"
if [ -f "$SCRIPT" ] && bash -n "$SCRIPT" 2>/dev/null; then
  r=0
  for s in authorized_keys /etc/ssh/sshd_config 'stat -c' 检查结束; do
    grep -q -- "$s" "$SCRIPT" || r=1
  done
fi
if [ -f "$OUT" ]; then
  n="$(grep -Ec '^(OK|WARN|INFO)' "$OUT")"
  [ "${n:-0}" -ge 6 ] || r=1
  grep -q '检查结束' "$OUT" || r=1
  grep -q 'authorized_keys' "$OUT" || r=1
  grep -q 'PermitRootLogin' "$OUT" || r=1
else
  r=1
fi
add_result "任务4：$PROJ/ssh-audit.sh 存在、bash -n 通过、含 4 个检查要素；ssh-audit.out 至少 6 行 OK/WARN/INFO 且有汇总行" $r \
  "脚本要从 Obsidian 的 项目/scripts/ssh-audit.sh 正文整段复制（以 #!/usr/bin/env bash 开头、以 fi 结尾），放到 ~/practice/project/scripts/。运行用 bash 脚本 | tee ~/practice/05/ssh-audit.out 保存输出；只有标题、没有 OK/WARN/INFO 行，说明脚本被截断了。"

echo ""
finish
