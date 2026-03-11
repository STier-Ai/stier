$ErrorActionPreference = "Stop"

function Get-StatePath {
    $logsDir = Join-Path $PSScriptRoot "..\logs"
    New-Item -ItemType Directory -Path $logsDir -Force | Out-Null
    return Join-Path $logsDir "verification-state.json"
}

function Get-DefaultState {
    return [ordered]@{
        schemaVersion = 1
        originalPrompt = $null
        updatedAt = [DateTimeOffset]::UtcNow.ToString("o")
        selfReviewPending = $true
        requiredChecks = [ordered]@{
            lint = $false
            formatCheck = $false
            typecheck = $false
            build = $false
            test = $false
        }
        failures = [ordered]@{}
    }
}

function Read-State {
    $statePath = Get-StatePath
    if (-not (Test-Path $statePath)) {
        return Get-DefaultState
    }

    return Get-Content -Path $statePath -Raw | ConvertFrom-Json -AsHashtable
}

function Write-State($state) {
    $state.updatedAt = [DateTimeOffset]::UtcNow.ToString("o")
    $state | ConvertTo-Json -Depth 8 | Set-Content -Path (Get-StatePath) -Encoding utf8
}

function Emit-VerificationFailure([string]$command, [string]$resultText) {
    $message = "Verification failed for command: $command. Fix the issue, rerun the failing command, and then rerun the full verification pipeline from the repo root: bun run lint, bun run format:check, bun run typecheck, bun run build, bun run test."
    if (-not [string]::IsNullOrWhiteSpace($resultText)) {
        $message = "$message Failure details: $resultText"
    }

    @{
        decision = 'block'
        systemMessage = $message
        message = $message
    } | ConvertTo-Json -Compress
}

function Get-MatchedChecks([string]$command) {
    $matchedChecks = [System.Collections.Generic.List[string]]::new()

    if ($command -match '(?i)\bbun\s+run\s+lint\b') {
        $matchedChecks.Add('lint')
    }
    if ($command -match '(?i)\bbun\s+run\s+format:check\b') {
        $matchedChecks.Add('formatCheck')
    }
    if ($command -match '(?i)\bbun\s+run\s+typecheck\b') {
        $matchedChecks.Add('typecheck')
    }
    if ($command -match '(?i)\bbun\s+run\s+build\b') {
        $matchedChecks.Add('build')
    }
    if ($command -match '(?i)\bbun\s+run\s+test\b') {
        $matchedChecks.Add('test')
    }

    return $matchedChecks.ToArray()
}

try {
    $rawInput = [Console]::In.ReadToEnd()
    if ([string]::IsNullOrWhiteSpace($rawInput)) {
        exit 0
    }

    $payload = $rawInput | ConvertFrom-Json -AsHashtable
    if ($payload.toolName -ne 'bash') {
        exit 0
    }

    $toolArgs = $payload.toolArgs | ConvertFrom-Json -AsHashtable
    $command = [string]($toolArgs.command ?? '')
    if ([string]::IsNullOrWhiteSpace($command)) {
        exit 0
    }

    $matchedChecks = Get-MatchedChecks $command
    if ($matchedChecks.Count -eq 0) {
        exit 0
    }

    $state = Read-State
    $resultType = [string]($payload.toolResult.resultType ?? '')
    $resultText = [string]($payload.toolResult.textResultForLlm ?? '')
    $didPass = $resultType -eq 'success'

    foreach ($check in $matchedChecks) {
        $state.requiredChecks[$check] = $didPass
        if ($didPass) {
            $state.failures.Remove($check) | Out-Null
        }
        else {
            $state.failures[$check] = if ([string]::IsNullOrWhiteSpace($resultText)) { $resultType } else { $resultText }
        }
    }

    Write-State $state

    if (-not $didPass) {
        Emit-VerificationFailure $command $resultText
    }

    exit 0
}
catch {
    Write-Error $_.Exception.Message
    exit 1
}