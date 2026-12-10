#!/usr/bin/env bash
# 第 04 课自动验收脚本（只读）
# 检查：运维账号与组、sudo 片段的两份证据、授权记录、项目脚本 account-audit.sh 及其输出。
# 不修改、不删除、不安装任何东西，不使用 sudo。
# 用法：bash -s -- <结果文件夹> < 04-check.sh

RESULT_DIR="$1"
BASE="$HOME/practice/04"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0
TOTAL=0
MD=""

# 验收可能以 root 运行，而练习在普通用户家目录：自动找 /home/*/practice/04
if [ ! -d "$BASE" ]; then
  for d in /home/*/practice/04; do
    if [ -d "$d" ]; then BASE="$d"; break; fi
  done
fi
PROJ="$(dirname "$BASE")/project/scripts"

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
      echo "# 第 04 课验收结果"
      echo ""
      echo "- 时间：$NOW"
      echo "- 通过：$PASS / $TOTAL"
      echo ""
      printf '%s' "$MD"
      echo ""
      echo "> 本脚本只检查练习服务器上的账号、组、sudoers 片段和 \`~/practice/04/\` 下的文件。"
      echo "> \`visudo -c -f\` 需要 root，本脚本不使用 sudo，只验证你保存下来的 \`visudo-check.txt\` 输出；请确认那份输出来自这台机器。"
      echo "> Obsidian 库里的 \`项目/scripts/account-audit.sh\` 和 \`项目/里程碑/M1-基线加固.md\` 请自己确认已保存。"
    } > "$RESULT_DIR/04-验收结果.md"
    echo "结果已写入：$RESULT_DIR/04-验收结果.md"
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
  echo "⚠️  前置条件不满足：$BASE 不存在。请先在服务器上完成第 04 课的实操任务，然后重新运行验收。"
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，本次没有检查任何任务。"$'\n'
  finish
  exit 0
fi
for cmd in getent id stat grep; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "⚠️  缺少命令：$cmd，无法检查。请先确认基础工具可用。"
  fi
done

# 任务 1：账号、组、sudo 片段、两份证据
r=1
if getent passwd opsdeploy >/dev/null 2>&1; then
  r=0
  groups="$(id -nG opsdeploy 2>/dev/null)"
  case " $groups " in
    *" ops "*) ;;
    *) r=1 ;;
  esac
  case " $groups " in
    *" adm "*) ;;
    *) r=1 ;;
  esac
  case " $groups " in
    *" sudo "*) r=1 ;;
  esac
  ohome="$(getent passwd opsdeploy | cut -d: -f6)"
  if [ -n "$ohome" ] && [ -d "$ohome" ]; then
    hm="$(stat -c '%a' "$ohome" 2>/dev/null)"
    case "$hm" in
      *[1-7]) r=1 ;;
    esac
  else
    r=1
  fi
else
  r=1
fi
[ -f /etc/sudoers.d/opsdeploy ] || r=1
if [ -f /etc/sudoers.d/opsdeploy ]; then
  [ "$(stat -c '%a %U:%G' /etc/sudoers.d/opsdeploy 2>/dev/null)" = "440 root:root" ] || r=1
fi
if [ -f "$BASE/visudo-check.txt" ]; then
  grep -q 'parsed OK' "$BASE/visudo-check.txt" || r=1
else
  r=1
fi
if [ -f "$BASE/sudo-l.txt" ]; then
  # sudo 可能按终端宽度折行，先压成一行再匹配
  flat="$(tr '\n' ' ' < "$BASE/sudo-l.txt" | tr -s ' ')"
  printf '%s' "$flat" | grep -qi 'NOPASSWD' || r=1
  printf '%s' "$flat" | grep -q '/usr/bin/systemctl status nginx' || r=1
  printf '%s' "$flat" | grep -q '/usr/bin/id' || r=1
  # 出现「整段 ALL」说明授权过宽
  if printf '%s' "$flat" | grep -Eq '\(root\)[[:space:]]+ALL|\(ALL[[:space:]]*:'; then
    r=1
  fi
else
  r=1
fi
add_result "任务1：opsdeploy 存在且组正确（ops、adm，不含 sudo）；/etc/sudoers.d/opsdeploy 存在且为 0440 root:root；visudo-check.txt 有 parsed OK；sudo-l.txt 显示 NOPASSWD 且只有两条命令" $r \
  "逐项核对：①getent passwd opsdeploy 能查到；②id -nG opsdeploy 同时有 ops 和 adm，不能有 sudo；③家目录对其他用户不能有权限（750 或 700）；④/etc/sudoers.d/opsdeploy 存在，stat -c '%a %U:%G' 应是 440 root:root；⑤~/practice/04/visudo-check.txt 来自 sudo visudo -c -f /etc/sudoers.d/opsdeploy 2>&1 | tee …；⑥~/practice/04/sudo-l.txt 来自 sudo -l -U opsdeploy 2>&1 | tee …，且片段里没有 ALL。"

# 任务 2：授权记录 sudo-policy.txt
# 先去掉每行行首/行尾空白再比对：从 Obsidian 编号列表里的代码块复制时，
# 行首常带 3 个空格；它不改变记录的含义，不该因此判失败。
# 行尾空白顺带把 Windows 换行留下的 CR 也清掉。
r=1
REC="$BASE/sudo-policy.txt"
if [ -f "$REC" ]; then
  rec="$(sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' "$REC")"
  rb="$(printf '%s\n' "$rec" | sed -n 's/^rollback=//p' | head -n 1)"
  if printf '%s\n' "$rec" | grep -qx 'user=opsdeploy' \
     && printf '%s\n' "$rec" | grep -Eq '^group=.*ops.*adm' \
     && printf '%s\n' "$rec" | grep -qx 'allow=/usr/bin/id' \
     && printf '%s\n' "$rec" | grep -qx 'allow=/usr/bin/systemctl status nginx' \
     && printf '%s\n' "$rec" | grep -Eq '^why=.{4,}' \
     && printf '%s\n' "$rec" | grep -Eq '^risk=.{4,}' \
     && [ -n "$rb" ]; then
    case "$rb" in
      *sudoers.d*userdel*groupdel*) r=0 ;;
    esac
  fi
fi
add_result "任务2：sudo-policy.txt 的 user/group/两条 allow 格式正确，why、risk、rollback 都有说明" $r \
  "记录文件要求：user=opsdeploy；group= 行同时含 ops 和 adm；两条 allow= 与 sudoers 片段一字不差；why=、risk=、rollback= 三行等号后要有你自己的话（不能是模板原文，也不能空着）。rollback 要按顺序写到先删 /etc/sudoers.d/opsdeploy、再 userdel、再 groupdel（脚本按这个顺序查）。行首/行尾多几个空格不影响判定，脚本会先去掉空白再比对。"

# 任务 3：项目脚本与运行输出
r=1
SCRIPT="$PROJ/account-audit.sh"
OUT="$BASE/account-audit.out"
if [ -f "$SCRIPT" ] && bash -n "$SCRIPT" 2>/dev/null; then
  r=0
  for s in getent 'id -nG' /etc/sudoers.d /etc/passwd; do
    grep -q -- "$s" "$SCRIPT" || r=1
  done
else
  r=1
fi
if [ -f "$OUT" ]; then
  n="$(grep -Ec '^(OK|WARN|INFO)' "$OUT")"
  [ "${n:-0}" -ge 6 ] || r=1
  grep -q 'opsdeploy' "$OUT" || r=1
  grep -q '/etc/sudoers.d' "$OUT" || r=1
  grep -q '检查结束' "$OUT" || r=1
else
  r=1
fi
add_result "任务3：$PROJ/account-audit.sh 存在、bash -n 通过、含 4 个检查要素；account-audit.out 至少 6 行 OK/WARN/INFO 且有汇总行" $r \
  "脚本要从 Obsidian 的 项目/scripts/account-audit.sh 正文整段复制（以 #!/usr/bin/env bash 开头、以 fi 结尾），放到 ~/practice/project/scripts/。运行用 bash 脚本 | tee ~/practice/04/account-audit.out 保存输出。若脚本里搜不到 getent、id -nG、/etc/sudoers.d、/etc/passwd，说明粘的不是完整脚本。"

echo ""
finish
