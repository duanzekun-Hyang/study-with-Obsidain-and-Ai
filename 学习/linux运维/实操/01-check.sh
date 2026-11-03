#!/usr/bin/env bash
# 第 01 课自动验收脚本（只读）
# 只检查 ~/practice/01/ 下的结果，不修改、不删除、不安装任何东西，不使用 sudo。
# 用法：bash -s -- <结果文件夹> < 01-check.sh

RESULT_DIR="$1"
BASE="$HOME/practice/01"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0
TOTAL=0
MD=""

# 运行环境提示（只读）：本脚本检查的是练习服务器上的文件，不是 Windows 电脑
echo "运行环境：主机 $(hostname)，用户 $(whoami)，系统 $(uname -s)"
if [ "$(uname -s)" != "Linux" ]; then
  echo "⚠️  当前不是 Linux 系统，结果没有意义。请在练习服务器上运行本脚本。"
fi
if [ ! -d "$BASE" ]; then
  echo "⚠️  $BASE 不存在：请先在服务器上完成实操任务（或确认用的是运维用户）。"
fi
if [ -z "$1" ]; then
  echo "⚠️  没有指定结果文件夹，例如：bash -s -- ~/验收结果"
elif [ ! -d "$1" ]; then
  echo "⚠️  结果文件夹 $1 不存在。请先在服务器上运行：mkdir -p $1"
fi
echo ""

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

# 任务 1：etc-notes 与 hostname.txt
[ -d "$BASE/etc-notes" ]
add_result "任务1：$BASE/etc-notes 是目录" $? \
  "在 ~/practice/01/ 下创建名为 etc-notes 的目录（注意拼写和连字符）。"

if [ -f "$BASE/etc-notes/hostname.txt" ] && \
   [ "$(tr -d '\n' < "$BASE/etc-notes/hostname.txt")" = "$(hostname)" ]; then
  r=0
else
  r=1
fi
add_result "任务1：etc-notes/hostname.txt 存在且内容与 hostname 输出一致" $r \
  "文件内容要来自 hostname 命令的输出。想想 > 和 >> 有什么区别，并用 cat 看一下文件内容。"

# 任务 2：os-release 副本被移动并改名
cmp -s /etc/os-release "$BASE/logs/os-release.bak" 2>/dev/null
add_result "任务2：logs/os-release.bak 存在且内容与 /etc/os-release 相同" $? \
  "检查 ~/practice/01/logs/ 下是否有 os-release.bak，名字要完全一致；它的内容要和 /etc/os-release 一样。"

[ ! -e "$BASE/etc-notes/os-release.copy" ]
add_result "任务2：etc-notes/os-release.copy 已不存在（副本已移走）" $? \
  "移动之后，原来的位置里就不应该再有这个文件了。用 ls 看一下 etc-notes/ 里有什么。"

# 任务 3：tmp-junk 已删除，conf-count.txt 正确
[ ! -e "$BASE/tmp-junk" ]
add_result "任务3：tmp-junk 已删除" $? \
  "检查 ~/practice/01/tmp-junk 是否还存在。注意：rmdir 只能删空目录，删除非空目录需要其他选项，请查看 man rm。"

if [ -f "$BASE/conf-count.txt" ]; then
  got="$(tr -d ' \t\r\n' < "$BASE/conf-count.txt")"
  want="$(find /etc -maxdepth 1 -name '*.conf' 2>/dev/null | wc -l | tr -d ' ')"
  if [ -n "$got" ] && [ "$got" = "$want" ]; then
    r=0
  else
    r=1
  fi
else
  r=1
fi
add_result "任务3：conf-count.txt 中的数字与 /etc 第一层 *.conf 个数一致" $r \
  "文件里应该只有一个数字。先用 find 列出 /etc 第一层的 *.conf 文件（注意通配符要加引号），再统计个数；用 cat 检查文件内容是否只有数字。"

# 输出汇总
echo ""
echo "通过 $PASS / $TOTAL"

if [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ]; then
  {
    echo "# 第 01 课验收结果"
    echo ""
    echo "- 时间：$NOW"
    echo "- 通过：$PASS / $TOTAL"
    echo ""
    printf '%s' "$MD"
    echo ""
    echo "> 未通过的项目，请按提示回到 ~/practice/01/ 检查，修好后重新运行验收。"
  } > "$RESULT_DIR/01-验收结果.md"
  echo "结果已写入：$RESULT_DIR/01-验收结果.md"
else
  echo "未指定有效的结果文件夹，结果没有写入文件。用法：bash -s -- <结果文件夹>"
fi
