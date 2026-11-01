@echo off
title Moondream 2 Vision Server (Dynamic Adaptive Hardware Mode)
color 0B

echo ============================================================================
echo   MOONDREAM 2 VISION SERVER (DYNAMIC ADAPTIVE HARDWARE LAUNCHER)
echo   Token-Saver Visual Automation Bridge for Antigravity ^& Web QA
echo ============================================================================
echo.

set "PROJECT_ROOT=%~dp0.."
cd /d "%PROJECT_ROOT%"

:: 1. Check Node.js
where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js is not found in your system PATH.
    echo Please install Node.js (v18+) from https://nodejs.org
    pause
    exit /b 1
)

:: 2. Check Models
set "MODEL_FILE=%PROJECT_ROOT%\models\moondream2-q4_k.gguf"
if not exist "%MODEL_FILE%" (
    set "MODEL_FILE=%PROJECT_ROOT%\models\moondream2-text-model-f16.gguf"
)
set "MMPROJ_FILE=%PROJECT_ROOT%\models\moondream2-mmproj-f16.gguf"

if not exist "%MODEL_FILE%" (
    echo [!] Model weights not found in models\
    echo [>] Running automated model downloader...
    powershell -ExecutionPolicy Bypass -File "%PROJECT_ROOT%\scripts\download-models.ps1"
    if %ERRORLEVEL% neq 0 (
        echo [ERROR] Failed to download models.
        pause
        exit /b 1
    )
)

if not exist "%MMPROJ_FILE%" (
    echo [!] Vision projector not found in models\
    echo [>] Running automated model downloader...
    powershell -ExecutionPolicy Bypass -File "%PROJECT_ROOT%\scripts\download-models.ps1"
    if %ERRORLEVEL% neq 0 (
        echo [ERROR] Failed to download vision projector.
        pause
        exit /b 1
    )
)

:: 3. Check Engine Executable
set "LLAMA_BIN=%PROJECT_ROOT%\engine\llama-server.exe"
if not exist "%LLAMA_BIN%" (
    where llama-server.exe >nul 2>nul
    if %ERRORLEVEL% neq 0 (
        echo [!] llama-server.exe was not found in engine\ or PATH.
        echo [>] Automatically setting up compatible llama.cpp engine...
        powershell -ExecutionPolicy Bypass -File "%PROJECT_ROOT%\scripts\setup-engine.ps1"
        if %ERRORLEVEL% neq 0 (
            echo [ERROR] Engine setup failed.
            pause
            exit /b 1
        )
    )
)

:: 4. Launch with Dynamic Hardware Tuning
node "%PROJECT_ROOT%\src\hardware-detector.js" --launch

if %ERRORLEVEL% neq 0 (
    echo.
    echo [!] Server exited with code %ERRORLEVEL%.
    pause
)
