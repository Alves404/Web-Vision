@echo off
title Moondream 2 Vision Server (CPU Fallback Mode)
color 0E
echo ============================================================================
echo   MOONDREAM 2 VISION SERVER (CPU-ONLY INFERENCE)
echo   Token-Saver Visual Automation Bridge for Antigravity & Web QA
echo ============================================================================
echo.
echo  - Web UI & Local API:     http://127.0.0.1:5001
echo  - OpenAI Vision Endpoint: http://127.0.0.1:5001/v1/chat/completions
echo  - Hardware Acceleration:  CPU Multi-Threading (0 GPU layers)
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

:: Calculate safe CPU threads budget dynamically if not explicitly specified
if "%MOONDREAM_THREADS%"=="" (
    if "%NUMBER_OF_PROCESSORS%"=="" (
        set "MOONDREAM_THREADS=4"
    ) else if %NUMBER_OF_PROCESSORS% LEQ 2 (
        set "MOONDREAM_THREADS=1"
    ) else if %NUMBER_OF_PROCESSORS% LEQ 4 (
        set "MOONDREAM_THREADS=3"
    ) else if %NUMBER_OF_PROCESSORS% LEQ 8 (
        set "MOONDREAM_THREADS=6"
    ) else (
        set /a "MOONDREAM_THREADS=%NUMBER_OF_PROCESSORS%-2"
    )
)

if "%MOONDREAM_CTX%"=="" set "MOONDREAM_CTX=1536"

echo Starting Moondream 2 with: %MODEL_FILE% (CPU Mode, Safe Threads: %MOONDREAM_THREADS%, Ctx: %MOONDREAM_CTX%)
"%LLAMA_BIN%" ^
  --model "%MODEL_FILE%" ^
  --mmproj "%MMPROJ_FILE%" ^
  --gpu-layers 0 ^
  --ctx-size %MOONDREAM_CTX% ^
  --jinja ^
  --chat-template-file "%PROJECT_ROOT%\templates\moondream.jinja" ^
  --host 127.0.0.1 ^
  --port 5001 ^
  --threads %MOONDREAM_THREADS%

pause
