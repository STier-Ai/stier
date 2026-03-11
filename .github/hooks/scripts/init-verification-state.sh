#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOGS_DIR="$SCRIPT_DIR/../logs"
STATE_PATH="$LOGS_DIR/verification-state.json"
mkdir -p "$LOGS_DIR"

INPUT_JSON="$(cat)"
INPUT_JSON="$INPUT_JSON" STATE_PATH="$STATE_PATH" python3 - <<'PY'
import json
import os

raw_input = os.environ.get("INPUT_JSON", "")
payload = json.loads(raw_input) if raw_input.strip() else {}

state = {
    "schemaVersion": 1,
    "originalPrompt": payload.get("initialPrompt"),
    "updatedAt": None,
    "selfReviewPending": True,
    "requiredChecks": {
        "lint": False,
        "formatCheck": False,
        "typecheck": False,
        "build": False,
        "test": False,
    },
    "failures": {},
}

with open(os.environ["STATE_PATH"], "w", encoding="utf-8") as handle:
    json.dump(state, handle, indent=2)
PY