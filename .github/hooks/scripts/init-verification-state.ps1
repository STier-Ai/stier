$ErrorActionPreference = "Stop"

function Get-StatePath {
    $logsDir = Join-Path $PSScriptRoot "..\logs"
    New-Item -ItemType Directory -Path $logsDir -Force | Out-Null
    return Join-Path $logsDir "verification-state.json"
}

try {
    $rawInput = [Console]::In.ReadToEnd()
    $payload = if ([string]::IsNullOrWhiteSpace($rawInput)) { @{} } else { $rawInput | ConvertFrom-Json }
    $state = [ordered]@{
        schemaVersion = 1
        originalPrompt = $payload.initialPrompt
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

    $state | ConvertTo-Json -Depth 8 | Set-Content -Path (Get-StatePath) -Encoding utf8
    exit 0
}
catch {
    Write-Error $_.Exception.Message
    exit 1
}