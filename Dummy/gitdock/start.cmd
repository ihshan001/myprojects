@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22 or 24 LTS, then reopen this launcher.
  pause
  exit /b 1
)
if not exist "app\server.js" (
  echo Cannot find app\server.js. Keep start.cmd in the extracted gitdock folder.
  pause
  exit /b 1
)
set "GITDOCK_BIND=127.0.0.1"
set "GITDOCK_SWEEP_MS=5000"
echo Open http://localhost:3000 after the listening message appears.
echo Keep this window open. Press Ctrl+C to stop GitDock.
echo.
node app\server.js
pause
endlocal
