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
from pathlib import Path

state_path = Path(os.environ["STATE_PATH"])
raw_input = os.environ.get("INPUT_JSON", "")
if not raw_input.strip():
    raise SystemExit(0)

payload = json.loads(raw_input)
if payload.get("toolName") != "bash":
    raise SystemExit(0)

tool_args_raw = payload.get("toolArgs") or "{}"
tool_args = json.loads(tool_args_raw)
command = str(tool_args.get("command") or "")
if not command.strip():
    raise SystemExit(0)

checks = {
    "lint": "bun run lint",
    "formatCheck": "bun run format:check",
    "typecheck": "bun run typecheck",
    "build": "bun run build",
    "test": "bun run test",
}
matched = [name for name, needle in checks.items() if needle.lower() in command.lower()]
if not matched:
    raise SystemExit(0)

if state_path.exists():
    state = json.loads(state_path.read_text(encoding="utf-8"))
else:
    state = {
        "schemaVersion": 1,
        "originalPrompt": None,
        "updatedAt": None,
        "selfReviewPending": True,
        "requiredChecks": {name: False for name in checks},
        "failures": {},
    }

result = payload.get("toolResult") or {}
did_pass = result.get("resultType") == "success"
result_text = str(result.get("textResultForLlm") or result.get("resultType") or "")

for name in matched:
    state["requiredChecks"][name] = did_pass
    if did_pass:
        state["failures"].pop(name, None)
    else:
        state["failures"][name] = result_text

state_path.write_text(json.dumps(state, indent=2), encoding="utf-8")

if not did_pass:
    message = (
        f"Verification failed for command: {command}. Fix the issue, rerun the failing command, and then rerun the full verification pipeline from the repo root: "
        "bun run lint, bun run format:check, bun run typecheck, bun run build, bun run test."
    )
    if result_text:
        message += f" Failure details: {result_text}"
    print(json.dumps({"decision": "block", "systemMessage": message, "message": message}, separators=(",", ":")))
PY