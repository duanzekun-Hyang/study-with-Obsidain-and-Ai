#!/usr/bin/env bash
# 第 07 课自动验收脚本（只读）
# 检查：磁盘与 Swap 盘点记录、/etc/fstab 解读与 findmnt --verify 输出、M2 项目脚本 disk-audit.sh 及输出。
# 不修改、不删除、不安装任何东西，不使用 sudo。
# 用法：bash -s -- <结果文件夹> < 07-check.sh

RESULT_DIR="$1"
BASE="$HOME/practice/07"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0
TOTAL=0
MD=""

# 验收可能以 root 运行，而练习在普通用户家目录：自动找 /home/*/practice/07
if [ ! -d "$BASE" ]; then
  for d in /home/*/practice/07; do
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
      echo "# 第 07 课验收结果"
      echo ""
      echo "- 时间：$NOW"
      echo "- 通过：$PASS / $TOTAL"
      echo ""
      printf '%s' "$MD"
      echo ""
      echo "> 本脚本以只读方式核对 \`~/practice/07/\`、\`~/practice/project/scripts/disk-audit.sh\` 与本机 \`lsblk\`/\`df\`/\`swapon\`/\`findmnt --verify\` 状态。"
      echo "> Obsidian 库里的 \`项目/里程碑/M2-巡检与备份.md\` 与 \`项目/scripts/disk-audit.sh\` 请在完成实操后同步确认。"
    } > "$RESULT_DIR/07-验收结果.md"
    echo "结果已写入：$RESULT_DIR/07-验收结果.md"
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

# 读取 key=value 文件的辅助函数（自动去除 \r 和行首行尾空白）
get_kv() {
  local file="$1" key="$2"
  awk -F'=' -v k="$key" '
    {
      sub(/\r$/, "")
      gsub(/^[[:space:]]+|[[:space:]]+$/, "", $1)
      if ($1 == k) {
        val = substr($0, index($0, "=") + 1)
        gsub(/^[[:space:]]+|[[:space:]]+$/, "", val)
        print val
        exit
      }
    }
  ' "$file" 2>/dev/null
}

# 前置条件
if [ ! -d "$BASE" ]; then
  echo "⚠️  前置条件不满足：$BASE 不存在。请先在服务器上完成第 07 课的实操任务，然后重新运行验收。"
  MD="- ⚠️ 前置条件不满足：$BASE 不存在，本次没有检查任何任务。"$'\n'
  finish
  exit 0
fi
for cmd in lsblk df du swapon findmnt awk grep; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "⚠️  缺少命令：$cmd，无法完整检查。"
  fi
done

# 获取当前真实系统状态用于动态核对
ACTUAL_DISK_COUNT="$(lsblk -e 7 -dn -o TYPE 2>/dev/null | grep -cx 'disk')"
ACTUAL_ROOT_DEV="$(findmnt -n -o SOURCE / 2>/dev/null)"
ACTUAL_ROOT_FS="$(findmnt -n -o FSTYPE / 2>/dev/null)"
ACTUAL_SWAP_TYPE="$(swapon --show --noheadings -o TYPE 2>/dev/null | head -n 1 | tr -d '[:space:]')"
ACTUAL_SWAP_SIZE="$(swapon --show --noheadings -o SIZE 2>/dev/null | head -n 1 | tr -d '[:space:]')"

# 任务 1：disk-inventory.txt 盘点记录核对
r=1
hint1=""
INV="$BASE/disk-inventory.txt"
if [ ! -f "$INV" ]; then
  hint1="缺少 $INV，请先按任务 1 模板创建并填写 9 个字段。"
else
  r=0
  missing=""
  for k in DiskCount RootDevice RootFS RootUsePct RootInodeUsePct HasDataDisk SwapType SwapSize PracticeTopDir; do
    v="$(get_kv "$INV" "$k")"
    if [ -z "$v" ] || printf '%s' "$v" | grep -qE '[<>]'; then
      missing="${missing} ${k}"
      r=1
    fi
  done
  if [ "$r" -ne 0 ]; then
    hint1="以下字段缺失或仍保留了尖括号占位符：${missing}。"
  else
    dc="$(get_kv "$INV" DiskCount)"
    rd="$(get_kv "$INV" RootDevice)"
    rfs="$(get_kv "$INV" RootFS)"
    rup="$(get_kv "$INV" RootUsePct)"
    riup="$(get_kv "$INV" RootInodeUsePct)"
    hdd="$(get_kv "$INV" HasDataDisk | tr '[:upper:]' '[:lower:]')"
    st="$(get_kv "$INV" SwapType | tr '[:upper:]' '[:lower:]')"
    ssz="$(get_kv "$INV" SwapSize | tr '[:lower:]' '[:upper:]')"

    err=""
    [ "$dc" = "$ACTUAL_DISK_COUNT" ] || err="${err} DiskCount(期望 ${ACTUAL_DISK_COUNT})"
    [ "$rd" = "$ACTUAL_ROOT_DEV" ] || err="${err} RootDevice(期望 ${ACTUAL_ROOT_DEV})"
    [ "$rfs" = "$ACTUAL_ROOT_FS" ] || err="${err} RootFS(期望 ${ACTUAL_ROOT_FS})"
    printf '%s' "$rup" | grep -qE '^[0-9]{1,3}%$' || err="${err} RootUsePct格式应如35%"
    printf '%s' "$riup" | grep -qE '^[0-9]{1,3}%$' || err="${err} RootInodeUsePct格式应如6%"
    if [ "$ACTUAL_DISK_COUNT" = "1" ]; then
      [ "$hdd" = "no" ] || err="${err} HasDataDisk(本机仅1块系统盘，应为no)"
    fi
    [ -z "$ACTUAL_SWAP_TYPE" ] || [ "$st" = "$ACTUAL_SWAP_TYPE" ] || err="${err} SwapType(期望 ${ACTUAL_SWAP_TYPE})"
    [ -z "$ACTUAL_SWAP_SIZE" ] || [ "$ssz" = "$(printf '%s' "$ACTUAL_SWAP_SIZE" | tr '[:lower:]' '[:upper:]')" ] || err="${err} SwapSize(期望 ${ACTUAL_SWAP_SIZE})"
    if [ -n "$err" ]; then
      r=1
      hint1="盘点字段与服务器实测不一致或格式有误：${err}。请重新核对 lsblk、df、swapon 输出。"
    fi
  fi
fi
add_result "任务1：disk-inventory.txt 完整记录了磁盘、容量、inode、Swap 与目录用量" $r "$hint1"

# 任务 2：findmnt-verify.out 与 fstab-notes.txt
r=1
hint2=""
VOUT="$BASE/findmnt-verify.out"
FNOTES="$BASE/fstab-notes.txt"
if [ ! -f "$VOUT" ] || [ ! -f "$FNOTES" ]; then
  hint2="缺少 $VOUT 或 $FNOTES，请完成任务 2 的校验输出重定向和 fstab 解读记录。"
else
  r=0
  err2=""
  if ! grep -q '0 parse errors' "$VOUT" 2>/dev/null || ! grep -q '0 errors' "$VOUT" 2>/dev/null; then
    r=1
    err2="${err2} findmnt-verify.out 未包含 0 parse errors / 0 errors（记得用 2>&1 把 stderr 一并写入）；"
  fi
  rid="$(get_kv "$FNOTES" RootIdType | tr '[:lower:]' '[:upper:]')"
  rfsck="$(get_kv "$FNOTES" RootFsckOrder)"
  swsrc="$(get_kv "$FNOTES" SwapSource)"
  whynot="$(get_kv "$FNOTES" WhyNotDevName)"
  safeopt="$(get_kv "$FNOTES" DataDiskSafeOption | tr '[:upper:]' '[:lower:]')"

  expected_rid="UUID"
  if grep -qE '^[[:space:]]*PARTUUID=.*[[:space:]]+/[[:space:]]+' /etc/fstab 2>/dev/null; then
    expected_rid="PARTUUID"
  fi
  [ "$rid" = "$expected_rid" ] || { r=1; err2="${err2} RootIdType 应为 ${expected_rid}；"; }
  [ "$rfsck" = "1" ] || { r=1; err2="${err2} RootFsckOrder 应为 1；"; }
  [ "$swsrc" = "/swapfile" ] || { r=1; err2="${err2} SwapSource 应为 /swapfile；"; }
  if [ -z "$whynot" ] || [ "${#whynot}" -lt 6 ] || printf '%s' "$whynot" | grep -qE '[<>]'; then
    r=1
    err2="${err2} WhyNotDevName 请用自己的话写清设备名漂移风险且不要保留尖括号；"
  fi
  if ! printf '%s' "$safeopt" | grep -q 'nofail'; then
    r=1
    err2="${err2} DataDiskSafeOption 应包含 nofail；"
  fi
  hint2="$err2"
fi
add_result "任务2：findmnt --verify 校验通过且 fstab-notes.txt 5 项解读准确" $r "$hint2"

# 任务 3：项目脚本 disk-audit.sh 与输出 disk-audit.out
r=1
hint3=""
SCRIPT="$PROJ/disk-audit.sh"
SOUT="$BASE/disk-audit.out"
if [ ! -f "$SCRIPT" ]; then
  hint3="缺少项目脚本 $SCRIPT，请把 项目/scripts/disk-audit.sh 部署到服务器固定目录并补全 2 处 TODO。"
else
  r=0
  err3=""
  if [ ! -x "$SCRIPT" ]; then
    r=1
    err3="${err3} 脚本缺少执行权限（用 chmod +x）；"
  fi
  if ! bash -n "$SCRIPT" 2>/dev/null; then
    r=1
    err3="${err3} 脚本未通过 bash -n 语法检查；"
  fi
  if grep -qE '^[[:space:]]*#[[:space:]]*TODO' "$SCRIPT" 2>/dev/null; then
    r=1
    err3="${err3} 脚本里仍有未完成的 # TODO 注释行，请补全并删除这两行 # TODO 注释；"
  fi
  if [ ! -f "$SOUT" ] || [ ! -s "$SOUT" ]; then
    r=1
    err3="${err3} 缺少非空的 $SOUT，请运行一次脚本并将输出保存到该文件；"
  else
    grep -qE '^ROOT_DISK_USE=[0-9]{1,3}%' "$SOUT" || { r=1; err3="${err3} disk-audit.out 缺少有效的 ROOT_DISK_USE=数字%；"; }
    grep -qE '^ROOT_INODE_USE=[0-9]{1,3}%' "$SOUT" || { r=1; err3="${err3} disk-audit.out 缺少有效的 ROOT_INODE_USE=数字%；"; }
    grep -qE '^SWAP_ACTIVE=yes' "$SOUT" || { r=1; err3="${err3} disk-audit.out 缺少 SWAP_ACTIVE=yes；"; }
    grep -qE '^FSTAB_VERIFY=PASS' "$SOUT" || { r=1; err3="${err3} disk-audit.out 缺少 FSTAB_VERIFY=PASS；"; }
    grep -q '检查结束' "$SOUT" || { r=1; err3="${err3} disk-audit.out 缺少「检查结束」汇总行；"; }
  fi
  hint3="$err3"
fi
add_result "任务3：项目脚本 disk-audit.sh 已补全可执行且 disk-audit.out 巡检输出完整" $r "$hint3"

finish
