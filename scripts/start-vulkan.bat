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
echo  - Hardware Acceleration:  Vulkan GPU Offload (99 layers)
echo  - Context Window:         2048 tokens
echo.

set PROJECT_ROOT=%~dp0..
cd /d "%PROJECT_ROOT%"

if not exist "%PROJECT_ROOT%\models\moondream2-q4_k.gguf" (
    echo [ERROR] Model file not found: models\moondream2-q4_k.gguf
    echo Please run 'powershell -ExecutionPolicy Bypass -File scripts\download-models.ps1' first.
    pause
    exit /b 1
)

if not exist "%PROJECT_ROOT%\models\moondream2-mmproj-f16.gguf" (
    echo [ERROR] Vision projector not found: models\moondream2-mmproj-f16.gguf
    echo Please run 'powershell -ExecutionPolicy Bypass -File scripts\download-models.ps1' first.
    pause
    exit /b 1
)

:: Check if local llama-server executable exists in engine/ or in system PATH
set LLAMA_BIN="%PROJECT_ROOT%\engine\llama-server.exe"
if not exist %LLAMA_BIN% (
    where llama-server.exe >nul 2>nul
    if %ERRORLEVEL% equ 0 (
        set LLAMA_BIN=llama-server.exe
    ) else (
        echo [ERROR] llama-server.exe was not found in engine\ or system PATH.
        echo Please download llama.cpp with Vulkan support or place llama-server.exe in engine\
        pause
        exit /b 1
    )
)

%LLAMA_BIN% ^
  --model "%PROJECT_ROOT%\models\moondream2-q4_k.gguf" ^
  --mmproj "%PROJECT_ROOT%\models\moondream2-mmproj-f16.gguf" ^
  --gpu-layers 99 ^
  --ctx-size 2048 ^
  --jinja ^
  --chat-template-file "%PROJECT_ROOT%\templates\moondream.jinja" ^
  --host 127.0.0.1 ^
  --port 5001 ^
  --threads 4

pause
