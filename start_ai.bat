@echo off
title Smart_CSM AI Backend
echo ==========================================
echo Starting Smart_CSM Local AI Backend...
echo ==========================================
cd /d "%~dp0server_ai"
echo [SYSTEM] Starting FastAPI Server on http://localhost:8000
set PYTHONPATH=%PYTHONPATH%;C:\Users\USER\AppData\Roaming\Python\Python314\site-packages
py -3.14 main.py
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Server failed with code %ERRORLEVEL%.
    pause
)
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Server failed with code %ERRORLEVEL%
    pause
)
pause
