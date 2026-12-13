#!/usr/bin/env bash
# ==============================================================================
# Web-Vision v2.0 — Dynamic Adaptive Hardware Launcher (Linux & macOS)
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_ROOT"

if ! command -v node >/dev/null 2>&1; then
    echo "[ERROR] Node.js 18+ is not installed or not in PATH."
    exit 1
fi

if [ ! -f "$PROJECT_ROOT/config/web-vision.json" ]; then
    MODEL_FILE="$PROJECT_ROOT/models/moondream2-q4_k.gguf"
    MMPROJ_FILE="$PROJECT_ROOT/models/moondream2-mmproj-f16.gguf"
    if [ ! -f "$MODEL_FILE" ] || [ ! -f "$MMPROJ_FILE" ]; then
        echo "[!] Pinned Moondream 2 Q4_K weights missing in models/. Running downloader..."
        node "$PROJECT_ROOT/scripts/download-models.js"
    fi
fi

LLAMA_BIN="$PROJECT_ROOT/engine/llama-server"
if [ ! -f "$LLAMA_BIN" ] && ! command -v llama-server >/dev/null 2>&1; then
    echo "[!] llama-server not found. Running cross-platform engine installer..."
    node "$PROJECT_ROOT/scripts/setup-engine.js"
fi

node "$PROJECT_ROOT/src/hardware-detector.js" --launch "$@"
