#!/usr/bin/env bash
# 第 13 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/13"

NOW="$(date '+%Y-%m-%d %H:%M:%S')"
PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 13 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/13-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""; SC="$BASE/check-args.sh"; EC="$BASE/exit-codes.txt"
if [ -L "$SC" ] || [ -L "$EC" ] || [ ! -O "$SC" ] || [ ! -O "$EC" ]; then r=1; h="$h 文件需属于当前练习用户且不是软链接。"; else
[ ! -f "$SC" ] && r=1 && h="${h} 缺少 check-args.sh;"
[ -f "$SC" ] && [ ! -x "$SC" ] && r=1 && h="${h} 缺少 +x;"
[ -f "$SC" ] && ! bash -n "$SC" 2>/dev/null && r=1 && h="${h} bash -n 失败;"
[ -f "$SC" ] && ! grep -Eq '^[[:space:]]*set[[:space:]]+(-[ou]+[[:space:]]+)+pipefail([[:space:]]|$)' "$SC" && r=1 && h="${h} 未开启 pipefail;"
[ -f "$SC" ] && ! grep -Eq '^[[:space:]]*[^#[:space:]].*>&2' "$SC" && r=1 && h="${h} 报错未重定向至 stderr(>&2);"
[ -f "$SC" ] && ! grep -Eq '^[[:space:]]*(readonly[[:space:]]+)?THRESHOLD="?[$][{]3:-80[}]' "$SC" && r=1 && h="${h} 缺少默认阈值;"
[ -f "$SC" ] && ! grep -Eq '^[[:space:]]*(function[[:space:]]+)?check_port[[:space:]]*[(][)]' "$SC" && r=1 && h="${h} 缺少 check_port 函数;"
if [ ! -s "$EC" ]; then r=1; h="${h} 缺少 exit-codes.txt;"
else
  [ "$(grep -Ec '^(NO_ARG_RC|OK_PORT_RC|BAD_PORT_RC)=' "$EC")" = 3 ] || { r=1; h="${h} 退出码记录重复或冲突;"; }
  [ "$(grep -Fxc 'NO_ARG_RC=1' "$EC")" = 1 ] || { r=1; h="${h} NO_ARG_RC 应为 1;"; }
  [ "$(grep -Fxc 'OK_PORT_RC=0' "$EC")" = 1 ] || { r=1; h="${h} OK_PORT_RC 应为 0;"; }
  [ "$(grep -Fxc 'BAD_PORT_RC=1' "$EC")" = 1 ] || { r=1; h="${h} BAD_PORT_RC 应为 1;"; }
fi
fi
# 验收 13：隔离进程、网络、临时目录；以可控 ss 输出复现端口状态。
# 无隔离环境时保留交付证据，不在宿主机裸跑练习代码。
probe13() (
  umask 077
  work=$(mktemp -d) || exit 2
  trap 'rm -rf -- "$work"' EXIT
  cp -- "$SC" "$work/check.sh" || exit 2
  cat > "$work/ss" <<'MOCK'
#!/bin/bash
echo "State Recv-Q Send-Q Local:Port Peer:Port"
echo "LISTEN 0 20 127.0.0.1:$TEST_PORT 0.0.0.0:*"
MOCK
  chmod 755 "$work/ss" || exit 2
  sandbox() {
    timeout -k 1 4 bwrap --unshare-all --die-with-parent --new-session --clearenv \
      --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
      --tmpfs /tmp --dev /dev --ro-bind "$work/check.sh" /tmp/check.sh --ro-bind "$work/ss" /tmp/ss \
      --chdir /tmp --setenv HOME /tmp --setenv PATH /tmp:/usr/bin:/bin --setenv TEST_PORT "$port" \
      /bin/bash --noprofile --norc "$@" </dev/null
  }
  ulimit -c 0 -f 64 -t 3 -v 131072 || exit 2
  port=$((20000+RANDOM))
  sandbox -c 'ss -tln | grep -q ":$TEST_PORT "' >/dev/null 2>&1 || exit 2
  run_case() {
    expected=$1
    shift
    sandbox /tmp/check.sh "$@" >"$work/out" 2>"$work/err"
    actual=$?
    [ "$expected" -eq "$actual" ] || return 1
    grep -Fq 'PORT_OK' "$work/err" && return 1
    grep -Fq 'PORT_FAIL' "$work/out" && return 1
    return 0
  }
  run_case 1 && [ -s "$work/err" ] && [ ! -s "$work/out" ] || exit 11
  run_case 1 demo && [ -s "$work/err" ] && [ ! -s "$work/out" ] || exit 12
  run_case 0 demo "$port" && grep -q 'PORT_OK' "$work/out" && grep -qx 'THRESHOLD=80' "$work/out" && [ ! -s "$work/err" ] || exit 13
  run_case 0 demo "$port" 93 && grep -qx 'THRESHOLD=93' "$work/out" && grep -q 'PORT_OK' "$work/out" && [ ! -s "$work/err" ] || exit 14
  run_case 1 demo "$((port+1))" && grep -q 'PORT_FAIL' "$work/err" && grep -qx 'THRESHOLD=80' "$work/out" || exit 15
  run_case 0 demo "$port" '' && grep -qx 'THRESHOLD=80' "$work/out" || exit 16
  exit 0
)
if [ "$r" -eq 0 ]; then
  if [ "$(id -u)" -ne 0 ] && command -v bwrap >/dev/null && command -v timeout >/dev/null; then
    probe13
    probe_rc=$?
  else
    probe_rc=2
  fi
  case "$probe_rc" in
    0) MD="$MD- 行为验证：通过（受控输入）"$'\n' ;;
    2) MD="$MD- 行为验证：待验证（需非 root 且可用的 bwrap 隔离环境，本次仅检查交付）"$'\n' ;;
    11|12) r=1; h="检查零参数和仅传服务名时的退出值及错误输出。" ;;
    13) r=1; h="检查监听端口的正常输出、默认阈值 80 和退出状态。" ;;
    14|16) r=1; h="检查传入阈值和空阈值的区别。" ;;
    15) r=1; h="检查端口未监听时的标准错误、阈值输出和最终失败状态。" ;;
    *) MD="$MD- 行为验证：环境中断，保留交付证据。"$'\n' ;;
  esac
fi
add_result "任务1：check-args.sh 交付核对（行为证据另列）" "$r" "$h"
finish
