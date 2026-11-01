#!/usr/bin/env bash
# ==============================================================================
# Moondream 2 Vision Server (Dynamic Adaptive Hardware Launcher for POSIX)
# ==============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_ROOT"

echo "============================================================================"
echo "  MOONDREAM 2 VISION SERVER (DYNAMIC ADAPTIVE HARDWARE LAUNCHER)"
echo "============================================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
    echo "[ERROR] Node.js is not installed or not in PATH."
    exit 1
fi

MODEL_FILE="$PROJECT_ROOT/models/moondream2-q4_k.gguf"
if [ ! -f "$MODEL_FILE" ]; then
    MODEL_FILE="$PROJECT_ROOT/models/moondream2-text-model-f16.gguf"
fi
MMPROJ_FILE="$PROJECT_ROOT/models/moondream2-mmproj-f16.gguf"

if [ ! -f "$MODEL_FILE" ] || [ ! -f "$MMPROJ_FILE" ]; then
    echo "[!] Model files missing in models/. Running downloader..."
    bash "$PROJECT_ROOT/scripts/download-models.sh"
fi

LLAMA_BIN="$PROJECT_ROOT/engine/llama-server"
if [ ! -f "$LLAMA_BIN" ] && ! command -v llama-server >/dev/null 2>&1; then
    echo "[!] llama-server not found. Running engine setup..."
    bash "$PROJECT_ROOT/scripts/setup-engine.sh"
fi

node "$PROJECT_ROOT/src/hardware-detector.js" --launch
