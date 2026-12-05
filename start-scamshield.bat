@echo off
setlocal

set "ROOT_DIR=%~dp0"

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python was not found in PATH.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm was not found in PATH.
    pause
    exit /b 1
)

echo Starting ScamShield Sentinel Backend (http://localhost:8000)...
start "ScamShield Sentinel Backend" cmd /k "cd /d "%ROOT_DIR%backend" && python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

echo Starting ScamShield Sentinel Frontend (http://localhost:5173)...
start "ScamShield Sentinel Frontend" cmd /k "cd /d "%ROOT_DIR%frontend" && npm run dev"

echo.
echo ScamShield Sentinel is starting in two separate windows:
echo   Backend API : http://localhost:8000
echo   OpenAPI Docs: http://localhost:8000/docs
echo   Frontend UI : http://localhost:5173
echo.
endlocal
