#!/usr/bin/env bash
# 第 26 课自动验收脚本（只读，无 sudo，无 set -e）
RESULT_DIR="$1"
BASE="$HOME/practice/26"
[ ! -d "$BASE" ] && for d in /home/*/practice/26; do [ -d "$d" ] && BASE="$d" && break; done
NOW="$(date '+%Y-%m-%d %H:%M:%S')"; PASS=0; TOTAL=0; MD=""

finish() { echo ""; echo "通过 $PASS / $TOTAL"; [ -n "$RESULT_DIR" ] && [ -d "$RESULT_DIR" ] && { echo "# 第 26 课验收结果"; echo ""; echo "- 时间：$NOW"; echo "- 通过：$PASS / $TOTAL"; echo ""; printf '%s' "$MD"; } > "$RESULT_DIR/26-验收结果.md"; }
add_result() { TOTAL=$((TOTAL + 1)); if [ "$2" -eq 0 ]; then PASS=$((PASS + 1)); echo "✅ $1"; MD="${MD}- ✅ $1"$'\n'; else echo "❌ $1"; echo "   提示：$3"; MD="${MD}- ❌ $1"$'\n'"  - 提示：$3"$'\n'; fi; }

echo "运行环境：主机 $(hostname 2>/dev/null)，用户 $(id -un)"
[ ! -d "$BASE" ] && { MD="- ⚠️ 前置条件不满足：$BASE 不存在。"$'\n'; finish; exit 0; }

# 任务 1
r=0; h=""
[ ! -s "$BASE/mdb_appdb.sql" ] && r=1 && h="${h} 缺少非空 mdb_appdb.sql;"
[ ! -s "$BASE/mdb-verify.out" ] || ! grep -q 'OK' "$BASE/mdb-verify.out" && r=1 && h="${h} mdb-verify.out 缺少 sha256 OK;"
[ ! -s "$BASE/mdb-verify.out" ] || ! grep -q 'mdb_ok' "$BASE/mdb-verify.out" && r=1 && h="${h} mdb-verify.out 缺少临时库查出的 mdb_ok;"
add_result "任务1：MariaDB --single-transaction 热备、校验与隔离临时库恢复通过" "$r" "$h"

# 任务 2
r=0; h=""
[ ! -s "$BASE/pg_appdb.dump" ] && r=1 && h="${h} 缺少非空 pg_appdb.dump;"
[ ! -s "$BASE/pg-verify.out" ] || ! grep -q 'pg_fc_ok' "$BASE/pg-verify.out" && r=1 && h="${h} pg-verify.out 缺少 pg_restore 查出的 pg_fc_ok;"
add_result "任务2：PostgreSQL 轻量单容器 pg_dump -Fc 与 pg_restore -j 2 并行恢复通过" "$r" "$h"
finish
