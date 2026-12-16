#!/usr/bin/env bash
# 第 28 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/28"
[ ! -d "$BASE" ] && for d in /home/*/practice/28; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 28 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/28-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

# 任务 1
r=0; h=""
[ ! -f "$BASE/backend/Dockerfile" ] && r=1 && h="${h} 缺少 backend/Dockerfile;"
[ ! -f "$BASE/compose.yaml" ] && r=1 && h="${h} 缺少 compose.yaml;"
[ -f "$BASE/compose.yaml" ] && grep -q '3306:3306' "$BASE/compose.yaml" && r=1 && h="${h} 违反红线：db 容器映射了宿主机 3306;"
[ ! -s "$BASE/api-9001.out" ] || ! grep -q 'p03_ok' "$BASE/api-9001.out" && r=1 && h="${h} api-9001.out 未返回 p03_ok;"
[ ! -s "$BASE/api-8443.out" ] || ! grep -q 'p03_ok' "$BASE/api-8443.out" && r=1 && h="${h} api-8443.out 未返回四跳查库 p03_ok;"
add_result "任务1：P03 三层容器编排与 8443 四跳真实查库全链路验收通过" "$r" "$h"

# 任务 2
r=0; h=""
[ ! -s "$BASE/backup/p03_appdb.sql" ] && r=1 && h="${h} 缺少非空 backup/p03_appdb.sql;"
[ ! -s "$BASE/p03-backup-verify.out" ] || ! grep -q 'OK' "$BASE/p03-backup-verify.out" && r=1 && h="${h} p03-backup-verify.out 缺少 OK;"
[ ! -s "$BASE/p03-backup-verify.out" ] || ! grep -q 'p03_ok' "$BASE/p03-backup-verify.out" && r=1 && h="${h} p03-backup-verify.out 缺少临时库查出的 p03_ok;"
add_result "任务2：P03 数据库热备、SHA-256 校验与隔离临时库恢复通过" "$r" "$h"
finish
