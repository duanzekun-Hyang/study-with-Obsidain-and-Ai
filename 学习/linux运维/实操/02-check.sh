#!/usr/bin/env bash
# 第 02 课自动验收脚本（只读）
# 只检查 ~/practice/02/ 下的结果，不修改、不删除、不安装任何东西，不使用 sudo。
# 用法：bash -s -- <结果文件夹> < 02-check.sh

RESULT_DIR="$1"
BASE="$HOME/practice/02"
# 验收可能以 root 运行（SSH主机是 root@…），而练习在普通用户家目录：自动找 /home/*/practice/02
if [ ! -d "$BASE" ]; then
  for d in /home/*/practice/02; do
    if [ -d "$d" ]; then BASE="$d"; break; fi
  done
fi
RUNAS=""
if [ "$(id -u)" = 0 ]; then
  case "$BASE" in
    /home/*/practice/*) RUNAS="$(printf '%s' "$BASE" | cut -d/ -f3)" ;;
  esac
fi
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0
TOTAL=4
MD=""

# 运行环境提示（只读）：本脚本检查的是练习服务器上的文件，不是 Windows 电脑
echo "运行环境：主机 $(hostname)，用户 $(whoami)，系统 $(uname -s)"
echo "检查目录：$BASE（当前用户 $(whoami)${RUNAS:+，/var/log 统计以 $RUNAS 运行}）"
if [ "$(uname -s)" != "Linux" ]; then
  echo "⚠️  当前不是 Linux 系统，结果没有意义。请在练习服务器上运行本脚本。"
fi
if [ -z "$1" ]; then
  echo "⚠️  没有指定结果文件夹，例如：bash -s -- ~/验收结果"
elif [ ! -d "$1" ]; then
  echo "⚠️  结果文件夹 $1 不存在，结果无法写入。"
fi
echo ""

# 输出汇总，并写入结果文件
finish() {
  echo ""
  echo "通过 $PASS / $TOTAL"
  if [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ]; then
    {
      echo "# 第 02 课验收结果"
      echo ""
      echo "- 时间：$NOW"
      echo "- 通过：$PASS / $TOTAL"
      echo ""
      printf '%s' "$MD"
      echo ""
      echo "> 系统日志每时每刻都在变化，任务4 的数字与验收时略有差异属于正常，本脚本允许小幅误差。未通过的项目请按提示回到 $BASE 检查，修好后重新运行验收。"
    } > "$RESULT_DIR/02-验收结果.md"
    echo "结果已写入：$RESULT_DIR/02-验收结果.md"
  else
    echo "未指定有效的结果文件夹，结果没有写入文件。用法：bash -s -- <结果文件夹>"
  fi
}

# 前置条件：练习目录不存在时，给出提示后直接结束，不一路报 ❌
if [ ! -d "$BASE" ]; then
  echo "⚠️  前置条件不满足：$BASE 不存在。请先在服务器上完成第 02 课的练习目录，然后重新运行验收。"
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，本次没有检查任何任务。"$'\n'
  finish
  exit 0
fi

# 记录一项检查结果
# $1 检查项名称  $2 返回码（0 = 通过）  $3 不通过时的提示
add_result() {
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

APP="$BASE/app.log"
ERRF="$BASE/errors.txt"
SHORT="$BASE/errors_short.txt"
LV="$BASE/levels.txt"
RES="$BASE/result.txt"

# 任务 1：app.log 格式正确，errors.txt 只含其中的 ERROR 行
r=1
if [ -f "$APP" ] && [ -f "$ERRF" ]; then
  n_all=$(wc -l < "$APP" | tr -d '[:space:]')
  n_err=$(awk '$3=="ERROR"' "$APP" | wc -l | tr -d '[:space:]')
  n_warn=$(awk '$3=="WARN"' "$APP" | wc -l | tr -d '[:space:]')
  e_lines=$(wc -l < "$ERRF" | tr -d '[:space:]')
  e_err=$(grep -c 'ERROR' "$ERRF")
  if [ "$n_all" -ge 8 ] && [ "$n_err" -ge 2 ] && [ "$n_warn" -ge 1 ] \
     && [ "$e_lines" -eq "$n_err" ] && [ "$e_err" -eq "$e_lines" ]; then
    r=0
  fi
fi
add_result "任务1：app.log 至少 8 行、第 3 列有 ERROR（≥2）和 WARN（≥1）；errors.txt 只含这些 ERROR 行" $r \
  "app.log 每行的格式是「日期 时间 级别 说明」，第 3 列是级别；它至少要 8 行，ERROR 至少 2 行、WARN 至少 1 行。errors.txt 的行数要等于 app.log 里 ERROR 的行数，而且每行都含 ERROR。想想 grep 的 -n、-c 分别是什么意思。"

# 任务 2：errors_short.txt 行数与 errors.txt 相同，且不再含 ERROR
r=1
if [ -f "$SHORT" ] && [ -f "$ERRF" ]; then
  s_lines=$(wc -l < "$SHORT" | tr -d '[:space:]')
  e_lines=$(wc -l < "$ERRF" | tr -d '[:space:]')
  s_err=$(grep -c 'ERROR' "$SHORT")
  if [ "$s_lines" -gt 0 ] && [ "$s_lines" -eq "$e_lines" ] && [ "$s_err" -eq 0 ]; then
    r=0
  fi
fi
add_result "任务2：errors_short.txt 行数与 errors.txt 相同，且不含 ERROR" $r \
  "替换结果要写进新文件 errors_short.txt，不要改动 errors.txt 本身；行数要和 errors.txt 一样多，文件里不能再出现 ERROR。sed 默认只替换每行的第一处匹配，要替换全部得加 g（global，全局）这个标记。"

# 任务 3：levels.txt 中 ERROR 和 WARN 的次数正确
r=1
if [ -f "$APP" ] && [ -f "$LV" ]; then
  r=0
  for lvl in ERROR WARN; do
    n=$(awk -v want="$lvl" '$3==want' "$APP" | wc -l | tr -d '[:space:]')
    if ! grep -Eq "^${lvl}[[:space:]]+${n}[[:space:]]*\$" "$LV"; then
      r=1
    fi
  done
fi
add_result "任务3：levels.txt 每行是「级别 次数」，ERROR 和 WARN 的次数与 app.log 一致" $r \
  "levels.txt 每行的格式是「级别名 空格 次数」，例如 ERROR 2。次数要和 app.log 第 3 列的统计结果一致。想一想：awk 的 \$3 是什么，怎样只让某个级别的行通过筛选？"

# 任务 4：result.txt 第 1 行 keyword=关键字，第 2 行是 /var/log 里该关键字的行数（允许小幅误差）
r=1
if [ -f "$RES" ]; then
  first="$(sed -n '1p' "$RES" | tr -d '\r')"
  kw=""
  case "$first" in
    keyword=*) kw="${first#keyword=}" ;;
  esac
  kw="$(printf '%s' "$kw" | sed 's/[[:space:]]*$//')"
  num="$(sed -n '2p' "$RES" | tr -d '[:space:]')"
  case "$num" in
    ''|*[!0-9]*) isnum=0 ;;
    *) isnum=1 ;;
  esac
  if [ -n "$kw" ] && [ "$isnum" -eq 1 ] && [ "$num" -gt 0 ]; then
    actual="$(if [ -n "$RUNAS" ]; then runuser -u "$RUNAS" -- grep -rIh -- "$kw" /var/log 2>/dev/null; else grep -rIh -- "$kw" /var/log 2>/dev/null; fi | wc -l | tr -d '[:space:]')"
    gap=$((num - actual))
    if [ "$gap" -lt 0 ]; then gap=$((-gap)); fi
    tol=$((actual / 10))
    if [ "$tol" -lt 3 ]; then tol=3; fi
    if [ "$gap" -le "$tol" ]; then
      r=0
    fi
  fi
fi
add_result "任务4：result.txt 第 1 行是 keyword=关键字，第 2 行的数字与 /var/log 中该关键字的行数一致（允许小幅误差）" $r \
  "result.txt 要两行：第 1 行 keyword=你选的关键字（等号两边不要空格），第 2 行只写一个大于 0 的数字。数字要来自一条管道：grep 的输出交给 wc -l 计数。注意 > 会清空原文件、>> 会追加到文件末尾。统计时要带上 -I 以跳过二进制文件。"

echo ""
finish
