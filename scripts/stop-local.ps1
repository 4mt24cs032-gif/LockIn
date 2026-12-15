# stop-local.ps1 - Stops the portable MongoDB, backend, and frontend started by start-local.ps1.

foreach ($port in 5173, 5000, 27017) {
  $processIds = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique

  foreach ($processId in $processIds) {
    try {
      $proc = Get-Process -Id $processId -ErrorAction Stop
      Stop-Process -Id $processId -Force
      Write-Host "Stopped $($proc.ProcessName) (PID $processId) on port $port"
    } catch {
      Write-Host "Could not stop PID $processId on port $port: $($_.Exception.Message)"
    }
  }
}

Write-Host 'LockIn stopped.' -ForegroundColor Green
