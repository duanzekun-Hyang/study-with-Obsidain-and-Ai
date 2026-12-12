#!/usr/bin/env bash
# 第 06 课自动验收脚本（只读）
# 检查：改前基线与账号复核、SSH 加固配置与生效值、端口盘点与风险回滚记录、项目脚本 p01-baseline-audit.sh 及输出。
# 不修改、不删除、不安装任何东西，不使用 sudo。
# 用法：bash -s -- <结果文件夹> < 06-check.sh

RESULT_DIR="$1"
BASE="$HOME/practice/06"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0
TOTAL=0
MD=""

# 验收可能以 root 运行，而练习在普通用户家目录：自动找 /home/*/practice/06
if [ ! -d "$BASE" ]; then
  for d in /home/*/practice/06; do
    if [ -d "$d" ]; then BASE="$d"; break; fi
  done
fi
PROJ="$(dirname "$BASE")/project/scripts"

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
      echo "# 第 06 课验收结果"
      echo ""
      echo "- 时间：$NOW"
      echo "- 通过：$PASS / $TOTAL"
      echo ""
      printf '%s' "$MD"
      echo ""
      echo "> 本脚本以只读方式核对 \`/etc/ssh/sshd_config.d/\`、\`/etc/ssh/sshd_config\`、监听端口、\`~/practice/06/\` 和 \`~/practice/project/scripts/p01-baseline-audit.sh\`。"
      echo "> 脚本不用 sudo，因此不运行 \`sudo sshd -t\` / \`sudo sshd -T\`；请确认你已经亲自执行过它们且通过。"
      echo "> 从 Windows 新开窗口实测「密钥登录成功」与「强制密码登录被拒」的结果由你人工核对；Obsidian 库里的 \`项目/里程碑/M1-基线加固.md\` 也请确认已补齐每项改动的风险与回滚方法。"
    } > "$RESULT_DIR/06-验收结果.md"
    echo "结果已写入：$RESULT_DIR/06-验收结果.md"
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
  echo "⚠️  前置条件不满足：$BASE 不存在。请先在服务器上完成第 06 课的实操任务，然后重新运行验收。"
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，本次没有检查任何任务。"$'\n'
  finish
  exit 0
fi
for cmd in ss grep awk stat id; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "⚠️  缺少命令：$cmd，无法完整检查。"
  fi
done
if [ ! -r /etc/ssh/sshd_config ]; then
  echo "⚠️  /etc/ssh/sshd_config 不可读，无法核对 sshd 配置。"
fi

# 任务 1：改前基线留存 + 运维账号 opsdeploy 仍在
r=1
BEFORE="$BASE/before-sshd.txt"
if [ -f "$BEFORE" ]; then
  b_norm="$(sed -e 's/\r$//' "$BEFORE")"
  r=0
  for kw in permitrootlogin passwordauthentication pubkeyauthentication kbdinteractiveauthentication; do
    printf '%s\n' "$b_norm" | grep -qiE "^[[:space:]]*${kw}[[:space:]]+" || r=1
  done
  if id opsdeploy >/dev/null 2>&1; then
    og="$(id -nG opsdeploy 2>/dev/null)"
    printf '%s\n' "$og" | grep -qw 'ops' || r=1
    printf '%s\n' "$og" | grep -qw 'adm' || r=1
  else
    r=1
  fi
fi
add_result "任务1：before-sshd.txt 记录了改前四项 SSH 开关，且运维账号 opsdeploy 仍在 ops 与 adm 组" $r \
  "确认 ~/practice/06/before-sshd.txt 存在，且包含 permitrootlogin、passwordauthentication、pubkeyauthentication、kbdinteractiveauthentication 四行（来自改前的 sudo sshd -T 筛选）；同时用 id opsdeploy 确认该账号在 ops 和 adm 组里。"

# 任务 2：10-hardening.conf 生效，四项开关达标，after-sshd.txt 一致，22 端口仍在监听
r=1
HARD="/etc/ssh/sshd_config.d/10-hardening.conf"
AFTER="$BASE/after-sshd.txt"
live_prl="$(conf_val PermitRootLogin | tr 'A-Z' 'a-z')"; live_prl="${live_prl:-prohibit-password}"
live_pwa="$(conf_val PasswordAuthentication | tr 'A-Z' 'a-z')"; live_pwa="${live_pwa:-yes}"
live_pka="$(conf_val PubkeyAuthentication | tr 'A-Z' 'a-z')"; live_pka="${live_pka:-yes}"
live_kbd="$(conf_val KbdInteractiveAuthentication | tr 'A-Z' 'a-z')"; live_kbd="${live_kbd:-yes}"

if [ -f "$HARD" ] && [ -s "$HARD" ] \
   && [ "$live_prl" = "no" ] && [ "$live_pwa" = "no" ] \
   && [ "$live_pka" = "yes" ] && [ "$live_kbd" = "no" ] \
   && ss -tln 2>/dev/null | grep -qE ':22[[:space:]]' \
   && [ -f "$AFTER" ]; then
  a_norm="$(sed -e 's/\r$//' "$AFTER")"
  r=0
  printf '%s\n' "$a_norm" | grep -qiE '^[[:space:]]*permitrootlogin[[:space:]]+no[[:space:]]*$' || r=1
  printf '%s\n' "$a_norm" | grep -qiE '^[[:space:]]*passwordauthentication[[:space:]]+no[[:space:]]*$' || r=1
  printf '%s\n' "$a_norm" | grep -qiE '^[[:space:]]*pubkeyauthentication[[:space:]]+yes[[:space:]]*$' || r=1
  printf '%s\n' "$a_norm" | grep -qiE '^[[:space:]]*kbdinteractiveauthentication[[:space:]]+no[[:space:]]*$' || r=1
fi
add_result "任务2：/etc/ssh/sshd_config.d/10-hardening.conf 生效（4 项开关全部达标），after-sshd.txt 与实际一致，22 端口正常监听" $r \
  "检查四点：①/etc/ssh/sshd_config.d/10-hardening.conf 是否存在且非空；②生效值是否满足 PermitRootLogin=no、PasswordAuthentication=no、PubkeyAuthentication=yes、KbdInteractiveAuthentication=no（注意是否有更靠前的 .conf 片段覆盖了它）；③是否已用 sudo sshd -T 筛选并保存到了 ~/practice/06/after-sshd.txt；④22 端口仍在监听。"

# 任务 3：端口基线记录 + 既有服务 80/8080 未动 + 风险与回滚说明
r=1
PORTS="$BASE/ports-baseline.txt"
RB="$BASE/rollback-plan.txt"
t3_reasons=""
if [ ! -f "$PORTS" ]; then
  t3_reasons="${t3_reasons}缺少 $PORTS；"
else
  grep -qE ':22[[:space:]]' "$PORTS" || t3_reasons="${t3_reasons}ports-baseline.txt 缺少 :22；"
  grep -qE ':80[[:space:]]' "$PORTS" || t3_reasons="${t3_reasons}ports-baseline.txt 缺少 :80；"
  grep -qE ':8080[[:space:]]' "$PORTS" || t3_reasons="${t3_reasons}ports-baseline.txt 缺少 :8080；"
fi
ss -tln 2>/dev/null | grep -qE ':80[[:space:]]' || t3_reasons="${t3_reasons}当前未检测到 80 端口监听；"
ss -tln 2>/dev/null | grep -qE ':8080[[:space:]]' || t3_reasons="${t3_reasons}当前未检测到 8080 端口监听；"
if [ ! -f "$RB" ]; then
  t3_reasons="${t3_reasons}缺少 $RB；"
else
  rb_chars="$(wc -m < "$RB" 2>/dev/null)"
  rb_chars="${rb_chars:-0}"
  if [ "$rb_chars" -eq 0 ]; then
    t3_reasons="${t3_reasons}服务器上的 rollback-plan.txt 是空文件（0 字，需把清单内容写入服务器文件，不能只写在 Obsidian 笔记里）；"
  else
    grep -qi 'PermitRootLogin' "$RB" || t3_reasons="${t3_reasons}rollback-plan.txt 未提及 PermitRootLogin；"
    grep -qiE 'PasswordAuthentication|密码' "$RB" || t3_reasons="${t3_reasons}rollback-plan.txt 未提及 PasswordAuthentication/密码；"
    grep -q '风险' "$RB" || t3_reasons="${t3_reasons}rollback-plan.txt 未写清「风险」；"
    grep -q '回滚' "$RB" || t3_reasons="${t3_reasons}rollback-plan.txt 未写清「回滚」；"
    grep -q 'TODO' "$RB" && t3_reasons="${t3_reasons}rollback-plan.txt 仍残留未删的 TODO；"
    [ "$rb_chars" -ge 80 ] || t3_reasons="${t3_reasons}rollback-plan.txt 当前仅 ${rb_chars} 字（需不少于 80 字）；"
  fi
fi
if [ -z "$t3_reasons" ]; then r=0; fi
add_result "任务3：ports-baseline.txt 含 22/80/8080 监听记录且既有服务未被改动；rollback-plan.txt 已写清风险与回滚方法" $r \
  "${t3_reasons}请按以上缺失项补齐后重跑验收。"

# 任务 4：综合基线脚本补全 TODO、语法通过，且加固后运行输出 0 WARN
r=1
SCRIPT="$PROJ/p01-baseline-audit.sh"
OUT="$BASE/p01-audit.out"
if [ -f "$SCRIPT" ] && bash -n "$SCRIPT" 2>/dev/null; then
  r=0
  grep -q 'TODO 1 尚未补全' "$SCRIPT" && r=1
  grep -q 'TODO 2 尚未补全' "$SCRIPT" && r=1
  grep -q 'KbdInteractiveAuthentication' "$SCRIPT" || r=1
  grep -q '8080' "$SCRIPT" || r=1
  if [ -f "$OUT" ]; then
    ok_n="$(grep -Ec '^OK[[:space:]]+' "$OUT")"
    [ "${ok_n:-0}" -ge 10 ] || r=1
    grep -q '检查结束' "$OUT" || r=1
    grep -q '0 项需要人工确认' "$OUT" || r=1
    grep -q '^WARN[[:space:]]' "$OUT" && r=1
  else
    r=1
  fi
fi
add_result "任务4：$PROJ/p01-baseline-audit.sh 已补全两处 TODO 且 bash -n 通过；p01-audit.out 全部 OK（0 项 WARN）" $r \
  "确认四点：①把 项目/scripts/p01-baseline-audit.sh 放到 ~/practice/project/scripts/ 后，已按注释补全 TODO 1（KbdInteractiveAuthentication）和 TODO 2（Nginx 8080）并删掉占位 warn；②bash -n 检查通过；③加固完成后再运行脚本并把输出保存到 ~/practice/06/p01-audit.out；④输出里没有 WARN 且汇总行显示 0 项需要人工确认。"

echo ""
finish
