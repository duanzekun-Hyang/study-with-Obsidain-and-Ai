#!/usr/bin/env bash
# M3 生产级服务健康检查与熔断自愈脚本 V3（第 17 课项目产物）
# 用法：./health-check.sh <service_name> <port> [disk_threshold]
set -uo pipefail

if (( $# < 2 )); then
  echo "Usage: $0 <service_name> <port> [disk_threshold]" >&2
  exit 1
fi

readonly SERVICE_NAME="$1"
readonly CHECK_PORT="$2"
readonly DISK_THRESHOLD="${3:-80}"
readonly MAX_RESTART_TRIES=3
readonly STATE_DIR="${HOME}/practice/17"
readonly LOG_FILE="${STATE_DIR}/health-check.log"
readonly CLEAN_DIR="${STATE_DIR}/tmp"
readonly FAIL_CNT_FILE="${STATE_DIR}/restart_fail_${SERVICE_NAME}.cnt"

mkdir -p "$STATE_DIR" "$CLEAN_DIR"

# 安全护栏：硬编码拒绝自动操作宿主机既有核心服务
if [[ "$SERVICE_NAME" == "apache2" || "$SERVICE_NAME" == "nginx" || "$SERVICE_NAME" == "mysql" ]]; then
  echo "Refuse auto-healing for protected host service: $SERVICE_NAME" >&2
  exit 2
fi

log() {
  printf '[%s] [%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$1" "$2" >> "$LOG_FILE"
}

trigger_heal_with_circuit_breaker() {
  local reason="$1"
  local fail_cnt=0
  [[ -f "$FAIL_CNT_FILE" ]] && fail_cnt="$(cat "$FAIL_CNT_FILE" 2>/dev/null || echo 0)"
  [[ "$fail_cnt" =~ ^[0-9]+$ ]] || fail_cnt=0

  # TODO: 补全连续失败次数达到 MAX_RESTART_TRIES 时的熔断判定（用 (( fail_cnt >= MAX_RESTART_TRIES ))）
  if false; then
    log "CIRCUIT-OPEN" "${SERVICE_NAME} 连续失败 ${fail_cnt} 次触发熔断锁定（原因：${reason}），停止自动拉起，请人工介入！"
    return 1
  fi

  fail_cnt=$((fail_cnt + 1))
  printf '%s\n' "$fail_cnt" > "$FAIL_CNT_FILE"
  log "ERROR" "${SERVICE_NAME} 异常（${reason}），第 ${fail_cnt}/${MAX_RESTART_TRIES} 次尝试拉起"
  if sudo -n systemctl start "$SERVICE_NAME" 2>/dev/null; then
    log "INFO" "${SERVICE_NAME} 自愈拉起成功"
    return 0
  else
    log "CRITICAL" "${SERVICE_NAME} 自愈拉起失败（若未配免密 sudo 请人工核查）"
    return 1
  fi
}

check_service_port_http() {
  if ! systemctl is-active --quiet "$SERVICE_NAME"; then
    trigger_heal_with_circuit_breaker "systemd 非 active"
    return $?
  fi
  if ! ss -tln | awk '{print $4}' | grep -qE ":${CHECK_PORT}$"; then
    trigger_heal_with_circuit_breaker "端口 ${CHECK_PORT} 未监听"
    return $?
  fi
  # TODO: 用 curl -fsS --max-time 3 "http://127.0.0.1:${CHECK_PORT}/" >/dev/null 2>&1 做业务级 HTTP 探活
  if false; then
    trigger_heal_with_circuit_breaker "HTTP 业务探活超时或非 2xx"
    return $?
  fi
  printf '0\n' > "$FAIL_CNT_FILE"
  log "OK" "${SERVICE_NAME} 进程/端口(${CHECK_PORT})/HTTP 业务探活全部正常"
  return 0
}

check_disk() {
  local usage
  usage="$(df -P / | awk 'NR==2 {gsub(/%/, "", $5); print $5}')"
  if (( usage >= DISK_THRESHOLD )); then
    log "WARN" "根分区使用率 ${usage}% >= ${DISK_THRESHOLD}%，清理白名单目录 7 天前临时文件"
    [[ -d "$CLEAN_DIR" ]] && find "$CLEAN_DIR" -type f -mtime +7 -delete
  else
    log "OK" "根分区使用率 ${usage}%，处于安全水位"
  fi
}

rc=0
check_service_port_http || rc=1
check_disk || rc=1
exit "$rc"
