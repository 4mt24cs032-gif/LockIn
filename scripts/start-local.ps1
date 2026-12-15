# start-local.ps1 - Starts the portable MongoDB, backend, and frontend for LockIn.
# Everything runs from this drive; no admin rights or system-wide install needed.
#
# Usage:  powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
# Stop:   powershell -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1

$ErrorActionPreference = 'Stop'

$root      = Split-Path -Parent $PSScriptRoot
$mongoRoot = Join-Path $root '.mongo'
$dataDir   = Join-Path $mongoRoot 'data'
$logDir    = Join-Path $mongoRoot 'logs'

New-Item -ItemType Directory -Force -Path $dataDir, $logDir | Out-Null

function Test-Port([int]$Port) {
  return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

function Wait-Port([int]$Port, [int]$Seconds = 40) {
  for ($i = 0; $i -lt $Seconds; $i++) {
    if (Test-Port $Port) { return $true }
    Start-Sleep -Seconds 1
  }
  return $false
}

# ─── 1. MongoDB (portable mongod) ──────────────────────────────────────────
$mongod = Get-ChildItem -Path $mongoRoot -Recurse -Filter mongod.exe -ErrorAction SilentlyContinue |
  Select-Object -First 1 -ExpandProperty FullName

if (-not $mongod) {
  throw "mongod.exe not found under $mongoRoot. Re-download the MongoDB ZIP archive."
}

if (-not (Test-Port 27017)) {
  Write-Host 'Starting MongoDB...' -ForegroundColor Cyan
  Start-Process -FilePath $mongod -WindowStyle Hidden -ArgumentList @(
    '--dbpath', $dataDir,
    '--bind_ip', '127.0.0.1',
    '--port', '27017',
    '--logpath', (Join-Path $logDir 'mongod.log'),
    '--logappend'
  )
  if (-not (Wait-Port 27017)) { throw "MongoDB did not start. Check $logDir\mongod.log" }
  Write-Host '  MongoDB is listening on 127.0.0.1:27017' -ForegroundColor Green
} else {
  Write-Host 'MongoDB is already running on 27017.' -ForegroundColor DarkGray
}

# ─── 2. Backend (Express + Socket.IO, port 5000) ───────────────────────────
if (-not (Test-Port 5000)) {
  Write-Host 'Starting backend on port 5000...' -ForegroundColor Cyan
  $node = (Get-Command node).Source
  Start-Process -FilePath $node -WorkingDirectory (Join-Path $root 'backend') -WindowStyle Hidden `
    -ArgumentList 'server.js' `
    -RedirectStandardOutput (Join-Path $logDir 'backend.out.log') `
    -RedirectStandardError (Join-Path $logDir 'backend.err.log')
  if (-not (Wait-Port 5000)) { throw "Backend did not start. Check $logDir\backend.err.log" }
  Write-Host '  Backend is listening on http://localhost:5000' -ForegroundColor Green
} else {
  Write-Host 'Backend is already running on 5000.' -ForegroundColor DarkGray
}

# ─── 3. Frontend (Vite, port 5173) ─────────────────────────────────────────
if (-not (Test-Port 5173)) {
  Write-Host 'Starting frontend on port 5173...' -ForegroundColor Cyan
  $npm = (Get-Command npm.cmd).Source
  Start-Process -FilePath $npm -WorkingDirectory (Join-Path $root 'frontend') -WindowStyle Hidden `
    -ArgumentList 'run', 'dev' `
    -RedirectStandardOutput (Join-Path $logDir 'frontend.out.log') `
    -RedirectStandardError (Join-Path $logDir 'frontend.err.log')
  if (-not (Wait-Port 5173)) { throw "Frontend did not start. Check $logDir\frontend.err.log" }
  Write-Host '  Frontend is listening on http://localhost:5173' -ForegroundColor Green
} else {
  Write-Host 'Frontend is already running on 5173.' -ForegroundColor DarkGray
}

Write-Host ''
Write-Host 'LockIn is running: http://localhost:5173' -ForegroundColor Magenta
Write-Host "Logs: $logDir" -ForegroundColor DarkGray
