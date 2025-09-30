#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <manifest-path>" >&2
  exit 1
fi

MANIFEST=$1
if [[ ! -f "$MANIFEST" ]]; then
  echo "Manifest not found: $MANIFEST" >&2
  exit 2
fi

required_steps=(SpecAgent ScaffoldAgent TestAgent SecAgent RefactorAgent DocsAgent)
missing=()
for step in "${required_steps[@]}"; do
  if ! grep -q "^[[:space:]]*- ${step}$" "$MANIFEST"; then
    missing+=("$step")
  fi
done

if (( ${#missing[@]} > 0 )); then
  echo "Manifest pipeline missing steps: ${missing[*]}" >&2
  exit 3
fi

echo "Manifest validation passed for ${MANIFEST}" >&2
