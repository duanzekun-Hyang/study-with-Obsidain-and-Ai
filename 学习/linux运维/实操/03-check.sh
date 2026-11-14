#!/usr/bin/env bash
# 第 03 课自动验收脚本（只读）
# 只检查 ~/practice/03/ 与 ~/practice/project/scripts/ 下的结果，
# 不修改、不删除、不安装任何东西，不使用 sudo。
# 用法：bash -s -- <结果文件夹> < 03-check.sh

RESULT_DIR="$1"
BASE="$HOME/practice/03"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0
TOTAL=0
MD=""

# 验收可能以 root 运行（SSH主机是 root@…），而练习在普通用户家目录：自动找 /home/*/practice/03
if [ ! -d "$BASE" ]; then
  for d in /home/*/practice/03; do
    if [ -d "$d" ]; then BASE="$d"; break; fi
  done
fi
PROJ="$(dirname "$BASE")/project/scripts"

RUNAS=""
if [ "$(id -u)" = 0 ]; then
  case "$BASE" in
    /home/*/practice/*) RUNAS="$(printf '%s' "$BASE" | cut -d/ -f3)" ;;
  esac
fi
if [ -n "$RUNAS" ]; then
  PRACTICE_USER="$RUNAS"
  PRACTICE_GROUP="$(id -gn "$RUNAS" 2>/dev/null || printf '%s' "$RUNAS")"
else
  PRACTICE_USER="$(id -un)"
  PRACTICE_GROUP="$(id -gn)"
fi
WANT_OWNER="$PRACTICE_USER:$PRACTICE_GROUP"

echo "运行环境：主机 $(hostname)，用户 $(whoami)，系统 $(uname -s)"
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

# 输出汇总，并写入结果文件
finish() {
  echo ""
  echo "通过 $PASS / $TOTAL"
  if [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ]; then
    {
      echo "# 第 03 课验收结果"
      echo ""
      echo "- 时间：$NOW"
      echo "- 通过：$PASS / $TOTAL"
      echo ""
      printf '%s' "$MD"
      echo ""
      echo "> 本脚本只检查练习服务器上的文件。Obsidian 库里的 \`项目/scripts/perm-audit.sh\`、\`项目/里程碑/M1-基线加固.md\` 和这次运行的记录，请自己确认已保存。"
    } > "$RESULT_DIR/03-验收结果.md"
    echo "结果已写入：$RESULT_DIR/03-验收结果.md"
  else
    echo "未指定有效的结果文件夹，结果没有写入文件。用法：bash -s -- <结果文件夹>"
  fi
}

# 记录一项检查结果
# $1 检查项名称  $2 返回码（0 = 通过）  $3 不通过时的提示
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

# 前置条件：练习目录不存在时给出提示后直接结束，不一路报 ❌
if [ ! -d "$BASE" ]; then
  echo "⚠️  前置条件不满足：$BASE 不存在。请先在服务器上完成第 03 课的实操任务，然后重新运行验收。"
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，本次没有检查任何任务。"$'\n'
  finish
  exit 0
fi

# 取权限的后三位（去掉前导 0 和特殊位），便于比较 0755 / 755 / 2770
# 特殊位（SGID、粘滞位）另外用 test -g / -k 检查，避免不同 stat 实现的位数差异
mode_of() {
  stat -c '%a' "$1" 2>/dev/null | sed 's/.*\([0-7]\{3\}\)$/\1/'
}
owner_of() {
  stat -c '%U:%G' "$1" 2>/dev/null
}

# 任务 1：site 目录树的权限与属主
r=0
for spec in \
  "site 755" \
  "site/bin 750" \
  "site/logs 750" \
  "site/bin/deploy.sh 750" \
  "site/share 770" \
  "site/share/inbox 777" \
  "site/share/report.txt 640"
do
  rel="${spec% *}"
  want="${spec##* }"
  p="$BASE/$rel"
  if [ ! -e "$p" ]; then
    r=1
    continue
  fi
  [ "$(mode_of "$p")" = "$want" ] || r=1
  [ "$(owner_of "$p")" = "$WANT_OWNER" ] || r=1
done
[ -g "$BASE/site/share" ] || r=1
[ -k "$BASE/site/share/inbox" ] || r=1
add_result "任务1：site 目录树 7 项权限与属主符合要求（含 SGID 2770、粘滞位 1777）" $r \
  "按任务清单逐项核对：site=755、site/bin=750、site/logs=750、site/bin/deploy.sh=750、site/share=2770、site/share/inbox=1777、site/share/report.txt=640，属主和属组都应是 $WANT_OWNER。用 stat -c '%a %U:%G %n' 路径… 一次看多项；2770 和 1777 是 4 位写法，有的 stat 只显示后三位，以 ls -ld 里的 s 和 t 为准。"

# 任务 2：umask 记录与实际的四个新建对象
r=1
REC="$BASE/umask-record.txt"
if [ -f "$REC" ] \
   && grep -Eq '^umask=022 file=644 dir=755[[:space:]]*$' "$REC" \
   && grep -Eq '^umask=077 file=600 dir=700[[:space:]]*$' "$REC" \
   && grep -q '666' "$REC" \
   && grep -q '777' "$REC" \
   && [ "$(mode_of "$BASE/umask/umask022-file.txt")" = "644" ] \
   && [ "$(mode_of "$BASE/umask/umask022-dir")" = "755" ] \
   && [ "$(mode_of "$BASE/umask/umask077-file.txt")" = "600" ] \
   && [ "$(mode_of "$BASE/umask/umask077-dir")" = "700" ]; then
  r=0
fi
add_result "任务2：umask-record.txt 两行格式正确且有 666/777 的解释；umask/ 下 4 个对象的权限正确" $r \
  "记录文件前两行要严格是 umask=022 file=644 dir=755 和 umask=077 file=600 dir=700（等号两边无空格）。第三行起用你自己的话解释，并同时提到 666 和 777。umask/ 下应有 umask022-file.txt(644)、umask022-dir(755)、umask077-file.txt(600)、umask077-dir(700)。别在 umask 077 的状态下建 022 的那两个对象。"

# 任务 3a：项目脚本已部署、语法正确、包含 5 个检查目标
r=1
SCRIPT="$PROJ/perm-audit.sh"
if [ -f "$SCRIPT" ] && bash -n "$SCRIPT" 2>/dev/null; then
  r=0
  for path in /etc/passwd /etc/shadow /etc/group /etc/hosts /tmp; do
    grep -q -- "$path" "$SCRIPT" || r=1
  done
fi
add_result "任务3：$PROJ/perm-audit.sh 存在、bash -n 通过，包含 5 个检查目标" $r \
  "先把脚本放到固定目录 ~/practice/project/scripts/perm-audit.sh，确认文件不是空的。用 bash -n 检查语法。脚本里应能搜到 /etc/passwd、/etc/shadow、/etc/group、/etc/hosts、/tmp 这五个目标。"

# 任务 3b：运行输出已保存，覆盖 5 个目标
r=1
OUT="$BASE/perm-audit.out"
if [ -f "$OUT" ]; then
  n=$(grep -Ec '^(OK|WARN)' "$OUT")
  if [ "$n" -ge 5 ]; then
    r=0
    for path in /etc/passwd /etc/shadow /etc/group /etc/hosts /tmp; do
      grep -Eq "^(OK|WARN)[[:space:]]+$path([[:space:]]|$)" "$OUT" || r=1
    done
  fi
fi
add_result "任务3：perm-audit.out 至少有 5 行 OK/WARN，覆盖 5 个检查目标" $r \
  "运行脚本时用 | tee ~/practice/03/perm-audit.out 保存输出。每行应以 OK 或 WARN 开头，后面跟路径；五个目标都要出现。如果某项是 WARN，不要改系统文件，把实际结果记到笔记里。"

echo ""
finish
