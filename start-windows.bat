@echo off
rem Double-click this to start the party on Windows.
title Rumpus
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  start "" "https://nodejs.org/en/download"
  echo.
  echo   Rumpus needs Node.js, which is free. Install it from nodejs.org, then double-click this again.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo   First time here, fetching a few bits...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo   Couldn't download everything. Check the internet connection and try again.
    pause
    exit /b 1
  )
)

call npm start
pause
