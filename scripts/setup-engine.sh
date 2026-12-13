#!/usr/bin/env bash
# ==============================================================================
# Web-Vision v2.0 — Automated llama.cpp Engine Installer (Linux / macOS)
# Delegates to cross-platform Node.js installer (resolves CUDA/Vulkan/Metal/CPU).
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="${1:-auto}"
FORCE_FLAG=""
if [ "${2:-}" = "true" ] || [ "${2:-}" = "--force" ] || [ "${1:-}" = "--force" ]; then
    FORCE_FLAG="--force"
fi
if [ "$BACKEND" = "--force" ]; then
    BACKEND="auto"
fi

node "$SCRIPT_DIR/setup-engine.js" --backend "$BACKEND" $FORCE_FLAG
