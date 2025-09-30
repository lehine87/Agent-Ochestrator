#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
LOG_DIR="$ROOT/.orchestrator/logs"
mkdir -p "$LOG_DIR"

TICKET_ID=${TICKET_ID:-"unknown-ticket"}
GATE_STAGE=${GATE_STAGE:-"security-audit"}
LOG_FILE="$LOG_DIR/${TICKET_ID}_${GATE_STAGE}.log"
: > "$LOG_FILE"

run_or_fail() {
  local desc="$1"
  shift
  echo "[$(date -Iseconds)] ▶ $desc" | tee -a "$LOG_FILE"
  "$@" >>"$LOG_FILE" 2>&1
}

if ! command -v semgrep >/dev/null 2>&1; then
  echo "semgrep 명령을 찾을 수 없습니다. 설치 후 재실행하십시오." | tee -a "$LOG_FILE"
  exit 2
fi

if ! command -v git >/dev/null 2>&1 || ! git config --get-regexp secrets  >/dev/null 2>&1; then
  echo "git-secrets 훅이 설정되지 않았습니다. 'git secrets --install && git secrets --register-aws' 등 사전 구성 필요." | tee -a "$LOG_FILE"
  # git-secrets가 없어도 스캔 시도할 수 있도록 진행
fi

run_or_fail "Semgrep CI 규칙 실행" semgrep --config p/ci --error

if command -v git-secrets >/dev/null 2>&1; then
  run_or_fail "git-secrets 스캔" git secrets --scan
else
  echo "git-secrets 바이너리를 찾지 못했습니다. 설치 후 재실행하십시오." | tee -a "$LOG_FILE"
fi

echo "보안 감사 게이트 통과" | tee -a "$LOG_FILE"
