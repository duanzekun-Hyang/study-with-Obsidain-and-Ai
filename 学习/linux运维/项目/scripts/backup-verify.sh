#!/usr/bin/env bash
# M2 目录归档与 SHA-256 指纹校验脚本（第 10 课项目产物）
# 用法：./backup-verify.sh <源目录> <输出前缀路径>
set -uo pipefail

if [ $# -lt 2 ]; then
  echo "Usage: $0 <src_dir> <out_prefix>" >&2
  exit 1
fi

SRC_DIR="$1"
OUT_PREFIX="$2"
OUT_TAR="${OUT_PREFIX}.tar.gz"
OUT_SHA="${OUT_PREFIX}.sha256"

if [ ! -d "$SRC_DIR" ]; then
  echo "ERROR: 源目录不存在: $SRC_DIR" >&2
  exit 2
fi

echo "=== M2 归档备份与指纹校验 ==="
echo "源目录：${SRC_DIR}"

# TODO: 用 tar -czf "$OUT_TAR" -C "$(dirname "$SRC_DIR")" "$(basename "$SRC_DIR")" 打包压缩

# TODO: 用 sha256sum "$OUT_TAR" > "$OUT_SHA" 生成校验指纹

if [ -s "$OUT_TAR" ] && sha256sum -c "$OUT_SHA" >/dev/null 2>&1; then
  echo "BACKUP_FILE=${OUT_TAR}"
  echo "SHA256_CHECK=OK"
else
  echo "SHA256_CHECK=FAIL"
  exit 1
fi

echo "检查结束：告警数 0"
exit 0
