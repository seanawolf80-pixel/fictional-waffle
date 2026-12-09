@echo off
title Website Builder
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Opening nodejs.org so you can install the LTS version.
  start "" https://nodejs.org
  pause
  exit /b 1
)
echo Starting Website Builder...
rem If an older copy of the app is still running, close it first so the new version can start.
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 4100 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -eq 'node') { Write-Host 'Closing the older copy that was still running...'; Stop-Process -Id $p.Id -Force } }"
timeout /t 1 /nobreak >nul
node app\server.js --open
pause
