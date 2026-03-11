#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOGS_DIR="$SCRIPT_DIR/../logs"
STATE_PATH="$LOGS_DIR/verification-state.json"
mkdir -p "$LOGS_DIR"

cat >/dev/null

STATE_PATH="$STATE_PATH" python3 - <<'PY'
import json
import os
from pathlib import Path

state_path = Path(os.environ["STATE_PATH"])
required_commands = {
    "lint": "bun run lint",
    "formatCheck": "bun run format:check",
    "typecheck": "bun run typecheck",
    "build": "bun run build",
    "test": "bun run test",
}

def emit_block(reason: str) -> None:
    print(json.dumps({"continue": True, "systemMessage": reason, "message": reason}, separators=(",", ":")))

if not state_path.exists():
    emit_block(
        "Before finishing, run the verification pipeline from the repo root: bun run lint, bun run format:check, bun run typecheck, bun run build, and bun run test. If any command fails, fix the issue and rerun the full pipeline."
    )
    raise SystemExit(0)

state = json.loads(state_path.read_text(encoding="utf-8"))
required_checks = state.get("requiredChecks") or {}
missing = [command for name, command in required_commands.items() if not required_checks.get(name)]

prompt = (state.get("originalPrompt") or "").strip()
if missing:
    reason = (
        "Before finishing, complete the verification pipeline from the repo root and rerun any failed steps until all pass. "
        f"Missing or failing checks: {', '.join(missing)}. After the pipeline passes, compare the implementation against the original request and verify every requested behavior is covered."
    )
    if prompt:
        reason += f" Original request: {prompt}"
    emit_block(reason)
    raise SystemExit(0)

if state.get("selfReviewPending", False):
    state["selfReviewPending"] = False
    state_path.write_text(json.dumps(state, indent=2), encoding="utf-8")
    reason = "Before finishing, do one final self-review: compare what you implemented against the original user request and confirm that all requested behaviors are fulfilled."
    if prompt:
        reason += f" Original request: {prompt}"
    emit_block(reason)
    raise SystemExit(0)
PY