#!/usr/bin/env bash
# ==============================================================================
# Moondream 2 GGUF Model Downloader (Linux / macOS)
# ==============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
MODELS_DIR="$PROJECT_ROOT/models"

mkdir -p "$MODELS_DIR"

PRECISION="${1:-Q4_K_M}"

echo "============================================================================"
echo "  MOONDREAM 2 GGUF MODEL DOWNLOADER"
echo "============================================================================"
echo " Destination: $MODELS_DIR"
echo " Precision:   $PRECISION"
echo ""

MMPROJ_DEST="$MODELS_DIR/moondream2-mmproj-f16.gguf"
if [ -f "$MMPROJ_DEST" ]; then
    echo "[OK] Vision projector already exists: moondream2-mmproj-f16.gguf"
else
    echo "[>] Downloading Vision Projector (~868 MB)..."
    curl -L "https://huggingface.co/moondream/moondream2-gguf/resolve/main/moondream2-mmproj-f16.gguf" -o "$MMPROJ_DEST"
    echo "[OK] Vision Projector downloaded."
fi

if [ "$PRECISION" = "Q4_K_M" ]; then
    TEXT_DEST="$MODELS_DIR/moondream2-q4_k.gguf"
    TEXT_URL="https://huggingface.co/corono1/moondream2-2b-q4_k_m-gguf/resolve/main/moondream2-text-model-q4_k_m.gguf"
else
    TEXT_DEST="$MODELS_DIR/moondream2-text-model-f16.gguf"
    TEXT_URL="https://huggingface.co/moondream/moondream2-gguf/resolve/main/moondream2-text-model-f16.gguf"
fi

if [ -f "$TEXT_DEST" ]; then
    echo "[OK] Text model already exists: $(basename "$TEXT_DEST")"
else
    echo "[>] Downloading Text Model ($PRECISION)..."
    curl -L "$TEXT_URL" -o "$TEXT_DEST"
    echo "[OK] Text model downloaded."
fi

echo ""
echo "============================================================================"
echo "  Setup Complete! All models downloaded to $MODELS_DIR"
echo "============================================================================"
