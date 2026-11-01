# Hardware Setup & Optimization Guide

## 1. Supported Hardware Profiles & VRAM Matrix

Moondream 2 is an ultra-compact vision-language model with ~1.86 billion parameters. Quantized with llama.cpp to 4-bit (`Q4_K_M`), the entire model and vision projector require **less than 2.2 GB of memory**.

| Hardware Profile | Target Hardware | Recommended Backend | VRAM / RAM Usage | Expected Inference Latency |
| :--- | :--- | :--- | :--- | :--- |
| **Profile A (Vulkan)** | AMD Radeon (RX 550, RX 580, Vega), Intel Arc | Vulkan (`ggml-vulkan.dll`) | ~2.1 GB VRAM | 0.6s – 1.0s |
| **Profile B (CUDA)** | NVIDIA GeForce GTX 1060+, RTX 20/30/40 series | CUDA (`ggml-cuda.dll`) | ~2.0 GB VRAM | 0.3s – 0.7s |
| **Profile C (Metal)** | Apple Silicon Mac (M1, M2, M3, M4) | Metal (native) | ~2.2 GB Unified Memory | 0.4s – 0.8s |
| **Profile D (CPU)** | Intel Core i3/i5/i7, AMD Ryzen (AVX2) | CPU Multi-threading | ~2.5 GB System RAM | 1.8s – 3.5s |

---

## 2. Step-by-Step Installation

### Step 1: Install Node.js
Ensure Node.js (version 18 or newer) is installed:
```bash
node -v
```

### Step 2: Download Model Weights
Run the automated downloader script to fetch `moondream2-q4_k.gguf` (~877 MB) and `moondream2-mmproj-f16.gguf` (~868 MB):

* **Windows (PowerShell):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts\download-models.ps1
  ```
* **Linux / macOS:**
  ```bash
  chmod +x scripts/download-models.sh
  ./scripts/download-models.sh
  ```

### Step 3: Obtain llama.cpp Binaries
Place `llama-server.exe` (or `llama-server` on Linux/macOS) into the `engine/` folder or ensure it is installed in your system `PATH`:

* Download official pre-built releases from [llama.cpp Releases](https://github.com/ggerganov/llama.cpp/releases):
  * For AMD / Intel GPUs: download the `llama-*-bin-win-vulkan-x64.zip` package.
  * For NVIDIA GPUs: download the `llama-*-bin-win-cuda-*.zip` package.
  * For CPU only: download the `llama-*-bin-win-avx2-x64.zip` package.
* Extract the DLLs and `llama-server.exe` into the `engine/` directory.

### Step 4: Start the Server
Launch the corresponding startup script for your hardware:

* **AMD / Intel Vulkan:**
  ```cmd
  scripts\start-vulkan.bat
  ```
* **NVIDIA CUDA:**
  ```cmd
  scripts\start-cuda.bat
  ```
* **CPU Only:**
  ```cmd
  scripts\start-cpu.bat
  ```

### Step 5: Verify the Service
Once started, verify that the server is listening:
* Open `http://127.0.0.1:5001` in your browser. You will see the llama.cpp interactive web chat interface.
* Test the vision endpoint by passing a sample screenshot through `src/vision-bridge.js`:
  ```bash
  node src/vision-bridge.js sample.png "What buttons are visible on screen?"
  ```
