@echo off
title Smart CSM - Unified Startup
echo ==========================================
echo Starting Smart CSM Full System...
echo ==========================================

:: 1. Launch the AI Backend in a NEW separate window
echo [SYSTEM] Launching Aqua AI Brain in a separate terminal...
start "Aqua AI Brain" cmd /c "start_ai.bat"

:: 2. Launch the Frontend in the CURRENT window
echo [SYSTEM] Starting Vite Dashboard...
echo [TIP] Don't close this window! If you do, the dashboard will stop.
echo ==========================================
npm run dev
