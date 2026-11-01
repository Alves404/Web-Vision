@echo off
title Moondream 2 Vision Server (Vulkan GPU Acceleration)
color 0B
echo ============================================================================
echo   MOONDREAM 2 VISION SERVER (VULKAN GPU - AMD RADEON / INTEL ARC / NVIDIA)
echo   Token-Saver Visual Automation Bridge for Antigravity & Web QA
echo ============================================================================
echo.
echo  - Web UI & Local API:     http://127.0.0.1:5001
echo  - OpenAI Vision Endpoint: http://127.0.0.1:5001/v1/chat/completions
echo  - Tip: For automatic tuning, run: scripts\start-auto.bat
echo.

set "PROJECT_ROOT=%~dp0.."
cd /d "%PROJECT_ROOT%"

set "MODEL_FILE=%PROJECT_ROOT%\models\moondream2-q4_k.gguf"
if not exist "%MODEL_FILE%" (
    set "MODEL_FILE=%PROJECT_ROOT%\models\moondream2-text-model-f16.gguf"
)
if not exist "%MODEL_FILE%" (
    echo [ERROR] Model file not found: models\moondream2-q4_k.gguf or models\moondream2-text-model-f16.gguf
    echo Please run 'powershell -ExecutionPolicy Bypass -File scripts\download-models.ps1' first.
    pause
    exit /b 1
)

set "MMPROJ_FILE=%PROJECT_ROOT%\models\moondream2-mmproj-f16.gguf"
if not exist "%MMPROJ_FILE%" (
    echo [ERROR] Vision projector not found: models\moondream2-mmproj-f16.gguf
    echo Please run 'powershell -ExecutionPolicy Bypass -File scripts\download-models.ps1' first.
    pause
    exit /b 1
)

set "LLAMA_BIN=%PROJECT_ROOT%\engine\llama-server.exe"
if not exist "%LLAMA_BIN%" (
    where llama-server.exe >nul 2>nul
    if %ERRORLEVEL% equ 0 (
        set "LLAMA_BIN=llama-server.exe"
    ) else (
        echo [ERROR] llama-server.exe was not found in engine\ or system PATH.
        echo Run 'powershell -ExecutionPolicy Bypass -File scripts\setup-engine.ps1' to install it automatically.
        pause
        exit /b 1
    )
)

:: Dynamic parameter overrides with safe defaults
if "%MOONDREAM_LAYERS%"=="" set "MOONDREAM_LAYERS=99"
if "%MOONDREAM_CTX%"=="" set "MOONDREAM_CTX=2048"
if "%MOONDREAM_THREADS%"=="" set "MOONDREAM_THREADS=4"

echo Starting Moondream 2 with: %MODEL_FILE% (Vulkan, Layers: %MOONDREAM_LAYERS%, Threads: %MOONDREAM_THREADS%)
"%LLAMA_BIN%" ^
  --model "%MODEL_FILE%" ^
  --mmproj "%MMPROJ_FILE%" ^
  --gpu-layers %MOONDREAM_LAYERS% ^
  --ctx-size %MOONDREAM_CTX% ^
  --jinja ^
  --chat-template-file "%PROJECT_ROOT%\templates\moondream.jinja" ^
  --host 127.0.0.1 ^
  --port 5001 ^
  --threads %MOONDREAM_THREADS%

pause
