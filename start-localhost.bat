@echo off
setlocal EnableDelayedExpansion

rem ============================================================
rem  FoldSnap - localhost launcher (Windows, double-click)
rem  Starts backend  http://localhost:8000  (API docs at /docs)
rem  Starts frontend http://localhost:5173 and opens browser
rem  To stop: close the two server windows (or Ctrl+C in them)
rem ============================================================

if /i "%~1"=="backend" goto :backend
if /i "%~1"=="frontend" goto :frontend

title FoldSnap - Localhost Launcher
cd /d "%~dp0"

echo.
echo  ============================================
echo   FoldSnap - starting local servers...
echo  ============================================
echo.

rem --- Check prerequisites -----------------------------------
where python >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Python not found in PATH.
    echo          Install Python 3.11+ from https://www.python.org/downloads/
    echo          and tick "Add python.exe to PATH" during setup.
    pause
    exit /b 1
)
where node >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Node.js not found in PATH.
    echo          Install Node.js 18+ from https://nodejs.org/
    pause
    exit /b 1
)

rem --- First-run setup: env files ----------------------------
if not exist "backend\.env" (
    echo  Creating backend\.env from .env.example ...
    copy /y "backend\.env.example" "backend\.env" >nul
)
if not exist "frontend\.env.local" (
    echo  Creating frontend\.env.local from .env.example ...
    copy /y "frontend\.env.example" "frontend\.env.local" >nul
)

rem --- First-run setup: frontend dependencies ----------------
if not exist "frontend\node_modules\.bin\vite.cmd" (
    echo  Installing frontend dependencies ^(npm install^) - first run only...
    call npm install --prefix frontend
    if errorlevel 1 (
        echo  [ERROR] npm install failed. See output above.
        pause
        exit /b 1
    )
)

rem --- Start servers in their own windows --------------------
rem (reuse a server if its port is already listening)
echo.
set "BACKEND_UP="
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" >nul 2>&1 && set "BACKEND_UP=1"
if defined BACKEND_UP echo  Backend already running on http://localhost:8000 - reusing it.
if not defined BACKEND_UP echo  Starting backend  - http://localhost:8000  ^(docs: /docs^)
if not defined BACKEND_UP start "FoldSnap Backend :8000" cmd /k ""%~f0" backend"

set "FRONTEND_UP="
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" >nul 2>&1 && set "FRONTEND_UP=1"
if defined FRONTEND_UP echo  Frontend already running on http://localhost:5173 - reusing it.
if not defined FRONTEND_UP echo  Starting frontend - http://localhost:5173
if not defined FRONTEND_UP start "FoldSnap Frontend :5173" cmd /k ""%~f0" frontend"

rem --- Wait for frontend to answer, then open browser --------
echo.
echo  Waiting for http://localhost:5173 ...
set /a TRIES=0
:wait_frontend
curl -s -o nul http://localhost:5173 >nul 2>&1 && goto :open_browser
set /a TRIES+=1
if %TRIES% GEQ 30 echo  Frontend is taking a while - opening browser anyway, refresh if needed.
if %TRIES% GEQ 30 goto :open_browser
ping -n 2 127.0.0.1 >nul
goto :wait_frontend

:open_browser
echo  Opening http://localhost:5173 in your browser...
start "" "http://localhost:5173"

echo.
echo  ============================================
echo   FoldSnap is running:
echo     App:      http://localhost:5173
echo     API docs: http://localhost:8000/docs
echo     Health:   http://localhost:8000/health
echo.
echo   Keep the two server windows open while using it.
echo   Close those windows (or Ctrl+C in them) to stop.
echo  ============================================
echo.
pause
exit /b 0


rem ============================================================
:backend
title FoldSnap Backend :8000
cd /d "%~dp0backend"

set "PY=python"
if exist ".venv\Scripts\python.exe" set "PY=%~dp0backend\.venv\Scripts\python.exe"

rem Install backend deps only if uvicorn is missing (fast check)
"%PY%" -c "import uvicorn" >nul 2>&1
if errorlevel 1 (
    echo  Installing backend dependencies ^(pip install^) - first run only...
    "%PY%" -m pip install -r requirements.txt
)

echo  Backend: http://localhost:8000  ^(docs at /docs^)  - Ctrl+C to stop
"%PY%" -m uvicorn app.main:app --reload --port 8000
echo.
echo  Backend stopped. Press any key to close...
pause >nul
exit /b 0


rem ============================================================
:frontend
title FoldSnap Frontend :5173
cd /d "%~dp0frontend"

echo  Frontend: http://localhost:5173  - Ctrl+C to stop
call npm run dev
echo.
echo  Frontend stopped. Press any key to close...
pause >nul
exit /b 0
