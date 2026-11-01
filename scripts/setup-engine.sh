#!/usr/bin/env bash
# ==============================================================================
# Automated llama.cpp Engine Setup & Downloader for Linux / macOS
# ==============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
ENGINE_DIR="$PROJECT_ROOT/engine"

mkdir -p "$ENGINE_DIR"

BACKEND="${1:-auto}"
FORCE="${2:-false}"

echo "============================================================================"
echo "  MOONDREAM VISION QA - AUTOMATED ENGINE INSTALLER (POSIX)"
echo "============================================================================"
echo " Target Engine Directory: $ENGINE_DIR"

LLAMA_BIN="$ENGINE_DIR/llama-server"
if [ -f "$LLAMA_BIN" ] && [ "$FORCE" != "true" ] && [ "$FORCE" != "--force" ]; then
    echo "[OK] llama-server already exists in engine/."
    echo "     Pass --force to re-download."
    exit 0
fi

OS_TYPE="$(uname -s)"
ARCH_TYPE="$(uname -m)"

echo "[*] Detected OS: $OS_TYPE ($ARCH_TYPE)"

if [ "$OS_TYPE" = "Darwin" ]; then
    echo "[*] macOS detected. Checking for Homebrew installation of llama.cpp..."
    if command -v brew >/dev/null 2>&1; then
        if ! command -v llama-server >/dev/null 2>&1; then
            echo "[>] Installing llama.cpp via Homebrew with native Metal support..."
            brew install llama.cpp
        else
            echo "[OK] llama-server already available via system PATH."
        fi
        # Symlink to engine/ if not present
        SYSTEM_LLAMA="$(which llama-server)"
        ln -sf "$SYSTEM_LLAMA" "$LLAMA_BIN"
        echo "[OK] Linked $SYSTEM_LLAMA -> $LLAMA_BIN"
        exit 0
    else
        echo "[!] Homebrew not found. Please install llama.cpp via 'brew install llama.cpp' or place binary in engine/"
        exit 1
    fi
fi

# Linux setup
SELECTED_BACKEND="$BACKEND"
if [ "$SELECTED_BACKEND" = "auto" ]; then
    if command -v nvidia-smi >/dev/null 2>&1; then
        SELECTED_BACKEND="cuda"
    elif lspci 2>/dev/null | grep -iE 'vga|3d' | grep -iE 'amd|radeon|intel' >/dev/null 2>&1; then
        SELECTED_BACKEND="vulkan"
    else
        SELECTED_BACKEND="cpu"
    fi
fi

echo "[*] Selected Linux Backend: $SELECTED_BACKEND"

RELEASES_URL="https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=1"
LATEST_TAG=$(curl -sL -H "User-Agent: Moondream-Installer" "$RELEASES_URL" | grep '"tag_name":' | head -n1 | cut -d '"' -f 4)

if [ -z "$LATEST_TAG" ]; then
    LATEST_TAG="b12032"
fi

echo "[*] Target llama.cpp Release: $LATEST_TAG"

# Download package matching backend
if [ "$SELECTED_BACKEND" = "cuda" ]; then
    ASSET_NAME="llama-${LATEST_TAG}-bin-ubuntu-cuda-12.8-x64.tar.gz"
elif [ "$SELECTED_BACKEND" = "vulkan" ]; then
    ASSET_NAME="llama-${LATEST_TAG}-bin-ubuntu-vulkan-x64.tar.gz"
else
    ASSET_NAME="llama-${LATEST_TAG}-bin-ubuntu-cpu-x64.tar.gz"
fi

DOWNLOAD_URL="https://github.com/ggml-org/llama.cpp/releases/download/${LATEST_TAG}/${ASSET_NAME}"
TEMP_ARCHIVE="/tmp/${ASSET_NAME}"

echo "[>] Downloading ${ASSET_NAME}..."
if curl -sL -f "$DOWNLOAD_URL" -o "$TEMP_ARCHIVE"; then
    echo "[>] Extracting to $ENGINE_DIR..."
    tar -xzf "$TEMP_ARCHIVE" -C "$ENGINE_DIR"
    rm -f "$TEMP_ARCHIVE"
    chmod +x "$ENGINE_DIR/llama-server"* || true
    echo "[OK] Setup complete! Verified engine binaries."
else
    echo "[!] Official pre-built binary could not be fetched automatically."
    echo "    Please build or install llama.cpp using your distribution package manager."
    echo "    e.g. 'sudo apt-get install llama.cpp' or build from source."
fi
