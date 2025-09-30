#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
LOG_DIR="$ROOT/.orchestrator/logs"
METRICS_FILE="$ROOT/.orchestrator/metrics.json"
mkdir -p "$LOG_DIR"

TICKET_ID=${TICKET_ID:-"unknown-ticket"}
GATE_STAGE=${GATE_STAGE:-"run_all"}
START_TIME=$(date -Iseconds)
COMMAND_RESULTS=()

run_command() {
  local name="$1"
  shift
  local log_file="$LOG_DIR/${TICKET_ID}_${GATE_STAGE}_${name}.log"
  local start_ms=$(date +%s%3N)
  echo "[$(date -Iseconds)] ▶ $name" | tee "$log_file"
  if "$@" >>"$log_file" 2>&1; then
    local status="OK"
  else
    local status="FAIL"
  fi
  local end_ms=$(date +%s%3N)
  local duration=$((end_ms - start_ms))
  COMMAND_RESULTS+=("{\"name\":\"$name\",\"status\":\"$status\",\"log\":\"${log_file#$ROOT/}\",\"duration_ms\":$duration}")
  if [[ "$status" != "OK" ]]; then
    echo "❌ ${name} 실패 – 로그: ${log_file}" >&2
    update_metrics "failure"
    exit 1
  else
    echo "✅ ${name} 성공" >&2
  fi
}

update_metrics() {
  local outcome="$1"
  local joined=""
  if (( ${#COMMAND_RESULTS[@]} > 0 )); then
    joined=$(printf ",%s" "${COMMAND_RESULTS[@]}")
    joined="[${joined:1}]"
  else
    joined="[]"
  fi
  node - "$METRICS_FILE" "$TICKET_ID" "$GATE_STAGE" "$START_TIME" "$(date -Iseconds)" "$outcome" "$joined" <<'NODE'
const fs = require('fs');
const path = process.argv[2];
const ticket = process.argv[3];
const stage = process.argv[4];
const startedAt = process.argv[5];
const finishedAt = process.argv[6];
const outcome = process.argv[7];
const commandsRaw = process.argv[8];
let data = {};
try {
  data = JSON.parse(fs.readFileSync(path, 'utf8'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
if (!data.gates) data.gates = [];
data.gates.push({
  ticket,
  stage,
  startedAt,
  finishedAt,
  outcome,
  commands: JSON.parse(commandsRaw)
});
fs.writeFileSync(path, JSON.stringify(data, null, 2));
NODE
}

run_command "pnpm-typecheck" pnpm typecheck
run_command "pnpm-lint" pnpm lint
run_command "pnpm-test" pnpm test -- --coverage
run_command "pnpm-build" pnpm build
run_command "cargo-test" cargo test

update_metrics "success"
