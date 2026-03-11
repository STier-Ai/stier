$ErrorActionPreference = "Stop"

function Get-StatePath {
    $logsDir = Join-Path $PSScriptRoot "..\logs"
    New-Item -ItemType Directory -Path $logsDir -Force | Out-Null
    return Join-Path $logsDir "verification-state.json"
}

function Read-State {
    $statePath = Get-StatePath
    if (-not (Test-Path $statePath)) {
        return $null
    }

    return Get-Content -Path $statePath -Raw | ConvertFrom-Json -AsHashtable
}

function Write-State($state) {
    $state.updatedAt = [DateTimeOffset]::UtcNow.ToString("o")
    $state | ConvertTo-Json -Depth 8 | Set-Content -Path (Get-StatePath) -Encoding utf8
}

function Emit-Continue([string]$reason) {
    @{
        continue = $true
        systemMessage = $reason
        message = $reason
    } | ConvertTo-Json -Compress
}

try {
    [void][Console]::In.ReadToEnd()
    $state = Read-State
    $requiredCommands = [ordered]@{
        lint = 'bun run lint'
        formatCheck = 'bun run format:check'
        typecheck = 'bun run typecheck'
        build = 'bun run build'
        test = 'bun run test'
    }

    if ($null -eq $state) {
        Emit-Continue 'Before finishing, run the verification pipeline from the repo root: bun run lint, bun run format:check, bun run typecheck, bun run build, and bun run test. If any command fails, fix the issue and rerun the full pipeline.'
        exit 0
    }

    $missing = [System.Collections.Generic.List[string]]::new()
    foreach ($entry in $requiredCommands.GetEnumerator()) {
        if (-not ($state.requiredChecks.ContainsKey($entry.Key) -and $state.requiredChecks[$entry.Key])) {
            $missing.Add($entry.Value)
        }
    }

    if ($missing.Count -gt 0) {
        $prompt = [string]($state.originalPrompt ?? '')
        $promptSuffix = if ([string]::IsNullOrWhiteSpace($prompt)) { '' } else { " Original request: $prompt" }
        $reason = "Before finishing, complete the verification pipeline from the repo root and rerun any failed steps until all pass. Missing or failing checks: $($missing -join ', '). After the pipeline passes, compare the implementation against the original request and verify every requested behavior is covered.$promptSuffix"
        Emit-Continue $reason
        exit 0
    }

    if ($state.selfReviewPending) {
        $state.selfReviewPending = $false
        Write-State $state
        $prompt = [string]($state.originalPrompt ?? '')
        $reason = if ([string]::IsNullOrWhiteSpace($prompt)) {
            'Before finishing, do one final self-review: compare what was implemented against the original user request and confirm that all requested behaviors were fulfilled.'
        }
        else {
            "Before finishing, do one final self-review: compare what you implemented against the original user request and confirm that every requested behavior is fulfilled. Original request: $prompt"
        }

        Emit-Continue $reason
        exit 0
    }

    exit 0
}
catch {
    Write-Error $_.Exception.Message
    exit 1
}