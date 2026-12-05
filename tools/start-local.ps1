param([ValidateRange(1024, 65535)][int]$Port = 5173)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
    $nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $nodeCommand) { throw 'Node.js 22.12 or newer is required: https://nodejs.org/' }
    $version = [Version]((& $nodeCommand.Source --version).Trim().TrimStart('v'))
    if ($version -lt [Version]'22.12.0') { throw 'Please upgrade Node.js to version 22.12 or newer.' }
    $npmCommand = Get-Command npm.cmd -ErrorAction Stop
    if (-not (Test-Path -LiteralPath 'node_modules/vite/bin/vite.js')) {
        & $npmCommand.Source ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed; check your network and try again.' }
    }
    Write-Host "Local website: http://127.0.0.1:$Port/"
    Write-Host 'Keep this window open. Press Ctrl+C to stop.'
    & $npmCommand.Source run dev -- --port $Port
    if ($LASTEXITCODE -ne 0) { throw 'Local server failed to start. Check whether the port is already in use.' }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
