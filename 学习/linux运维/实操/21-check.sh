#!/usr/bin/env bash
# 第 21 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/21"
[ ! -d "$BASE" ] && for d in /home/*/practice/21; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 21 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/21-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

r=0; h=""
[ ! -f /etc/nginx/ssl/p02.crt ] && r=1 && h="${h} 缺少 /etc/nginx/ssl/p02.crt;"
[ ! -s "$BASE/cert-info.txt" ] && r=1 && h="${h} 缺少 cert-info.txt;"
[ -s "$BASE/cert-info.txt" ] && ! grep -q 'IP Address:127.0.0.1' "$BASE/cert-info.txt" && r=1 && h="${h} 证书 SAN 缺少 IP:127.0.0.1;"
[ ! -s "$BASE/key-perm.txt" ] || ! grep -qx '600' "$BASE/key-perm.txt" && r=1 && h="${h} 私钥权限 key-perm.txt 应为 600;"
add_result "任务1：带 IP SAN 扩展的自签证书签发与私钥 600 权限校验通过" "$r" "$h"
finish
