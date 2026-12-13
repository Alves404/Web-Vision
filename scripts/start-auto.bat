@echo off
title Web-Vision v2.0 Server (Dynamic Adaptive Hardware Launcher)
color 0B

echo ============================================================================
echo   WEB-VISION v2.0 — DYNAMIC ADAPTIVE HARDWARE LAUNCHER
echo   Hybrid ^& Standalone Zero-Cloud-Vision-Token Engine
echo ============================================================================
echo.

set "PROJECT_ROOT=%~dp0.."
cd /d "%PROJECT_ROOT%"

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js is not found in your system PATH.
    echo Install Node.js ^(v18+^) from https://nodejs.org
    pause
    exit /b 1
)

if not exist "%PROJECT_ROOT%\config\web-vision.json" (
    if not exist "%PROJECT_ROOT%\models\moondream2-q4_k.gguf" (
        echo [!] Official Moondream 2 Q4_K weights not found in models\
        node "%PROJECT_ROOT%\scripts\download-models.js"
        if %ERRORLEVEL% neq 0 (
            pause
            exit /b 1
        )
    )
    if not exist "%PROJECT_ROOT%\models\moondream2-mmproj-f16.gguf" (
        echo [!] Official vision projector not found in models\
        node "%PROJECT_ROOT%\scripts\download-models.js"
        if %ERRORLEVEL% neq 0 (
            pause
            exit /b 1
        )
    )
)

if not exist "%PROJECT_ROOT%\engine\llama-server.exe" (
    where llama-server.exe >nul 2>nul
    if %ERRORLEVEL% neq 0 (
        echo [!] llama-server.exe not found in engine\ or PATH. Installing automatically...
        node "%PROJECT_ROOT%\scripts\setup-engine.js"
        if %ERRORLEVEL% neq 0 (
            pause
            exit /b 1
        )
    )
)

node "%PROJECT_ROOT%\src\hardware-detector.js" --launch %*

if %ERRORLEVEL% neq 0 (
    echo.
    echo [!] Server exited with code %ERRORLEVEL%.
    pause
)
