# Hardware Setup & Dynamic Adaptation Guide

## 1. Adaptive Hardware Philosophy & Tier Matrix

Moondream 2 is an ultra-compact vision-language model (~1.86 billion parameters). When quantized to 4-bit (`Q4_K_M`), the entire model and multimodal projector require **less than 2.2 GB of memory**.

However, compute environments vary drastically: from low-end laptops with integrated graphics (Intel UHD / Iris Xe) and 8 GB of RAM to dedicated workstations with 24 GB NVIDIA RTX 4090 GPUs.

To provide a consistent, crash-free experience for **every user**, the suite introduces an **Adaptive Hardware Profiler** (`src/hardware-detector.js`) that automatically inspects the host workstation and classifies it into one of four performance tiers:

```mermaid
graph TD
    Host["Host Workstation Hardware"] --> Detector["Hardware Detector (src/hardware-detector.js)"]
    Detector --> RAM{"System RAM & VRAM"}
    RAM -->|VRAM < 3GB or iGPU| Tier1["Tier 1: Entry / Integrated GPU<br/>(10-18 GPU layers, capped threads)"]
    RAM -->|VRAM 3GB - 6GB| Tier2["Tier 2: Mainstream / Mid-Range GPU<br/>(99 layers offload, 2048 ctx)"]
    RAM -->|VRAM >= 8GB| Tier3["Tier 3: Pro / Workstation GPU<br/>(99 layers, 4096 ctx, Turbo Batch)"]
    RAM -->|No discrete GPU| Tier4["Tier 4: CPU AVX2 Multi-Threading<br/>(0 layers, dynamic thread headroom)"]
```

### Detailed Tier Matrix

| Performance Tier | Target Devices & Hardware | Recommended Backend | VRAM / RAM Footprint | GPU Layer Offload | Safe Thread Budget | Context Window | Typical Latency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tier 1: Entry / Integrated** *(Adaptive Low-VRAM)* | Intel UHD / Iris Xe, AMD Vega iGPU, discrete GPUs with $\le$ 2 GB VRAM (GTX 1050 2GB, RX 550 2GB), or 8 GB RAM systems | Vulkan / CPU Adaptive | ~1.6 GB – 1.8 GB | **10 to 18 layers** *(avoids VRAM thrashing and OS driver resets)* | $\le$ 3-4 threads (`Math.floor(cores * 0.6)`) | 1024 – 1536 tokens | ~0.9s – 1.4s |
| **Tier 2: Mainstream / Mid-Range** *(Full Offload)* | AMD Radeon RX 550 / 580 (4GB), NVIDIA GTX 1060 / 1650 / 1660 (4-6GB), RTX 2050 / 3050, Apple M1/M2 Base | Vulkan (`ggml-vulkan.dll`) / CUDA (`ggml-cuda.dll`) | ~2.1 GB VRAM | **99 layers** *(full GPU offload)* | `cores - 2` (4 to 6 threads) | 2048 tokens | ~0.4s – 0.7s |
| **Tier 3: Pro / Workstation** *(High-Throughput Turbo)* | NVIDIA RTX 3060 / 4060 / 4070 / 4080 / 4090 (8GB - 24GB), AMD Radeon 6700XT+, Apple M-Pro / M-Max | CUDA (`ggml-cuda.dll`) / Metal | ~2.2 GB – 4.5 GB | **99 layers** *(full GPU offload + Turbo Batch)* | `cores - 2` (up to 12 threads) | 4096 tokens *(deep DOM tree analysis)* | ~0.2s – 0.4s |
| **Tier 4: CPU Fallback / VM** *(AVX2 / Multi-Threading)* | Intel Core i3/i5/i7, AMD Ryzen (systems without discrete GPUs), Docker containers, GitHub Actions runners | CPU Multi-Threading | ~2.3 GB System RAM | **0 layers** *(pure CPU inference)* | Capped budget (`cores - 2` or `cores - 1`) | 1536 tokens | ~1.8s – 3.2s |

---

## 2. Automated 1-Click Installation ("Zero Friction")

### Step 1: Detect Your Hardware Profile
Inspect your compute tier and recommended settings:
```bash
npm run detect
```
This command runs native Node.js inspection (zero external dependencies) and writes the evaluated profile to `config/hardware-profile.json`.

### Step 2: Automated Engine Downloader (1-Click)
Instead of manually navigating GitHub releases and guessing whether you need Vulkan, CUDA, or AVX2 binaries, run:

* **Windows (PowerShell):**
  ```powershell
  npm run setup:engine
  # Or directly:
  powershell -ExecutionPolicy Bypass -File scripts\setup-engine.ps1
  ```
* **Linux / macOS:**
  ```bash
  ./scripts/setup-engine.sh
  ```

The installer queries your GPU configuration, downloads the official matching `llama.cpp` pre-built archive, extracts `llama-server` and required DLLs into `engine/`, and verifies executable functionality.

### Step 3: Download Model Weights (1-Click)
Fetch the quantized model (`moondream2-q4_k.gguf`) and vision projector (`moondream2-mmproj-f16.gguf`):
```bash
npm run download:models
```

*(Or run both engine + model downloads in one command: `npm run setup:all`)*

---

## 3. Starting the Server

### Option A: Dynamic Auto-Launcher (Recommended)
Automatically starts `llama-server` with parameters dynamically tuned to your machine:
```bash
npm run start:auto
```
*(On Windows, you can simply double-click `scripts\start-auto.bat`)*

### Option B: Manual Startup Scripts
If you prefer explicit control, pre-configured launcher scripts are available:
* **AMD / Intel Vulkan:** `scripts\start-vulkan.bat`
* **NVIDIA CUDA:** `scripts\start-cuda.bat`
* **CPU Fallback:** `scripts\start-cpu.bat`

#### Environment Variable Overrides
The startup scripts respect the following environment variables:
* `MOONDREAM_LAYERS`: Number of GPU layers to offload (default: `99` for Vulkan/CUDA, `0` for CPU).
* `MOONDREAM_THREADS`: CPU worker threads (default: dynamically computed).
* `MOONDREAM_CTX`: Context window size in tokens (default: `2048`).
* `MOONDREAM_PORT`: Listening port (default: `5001`).

---

## 4. Troubleshooting & Performance Tips

### A. Low-Memory / Integrated GPU (Tier 1) Optimization
* If your GPU has only 2 GB of VRAM or shares system RAM (Intel UHD, AMD Vega), running with `--gpu-layers 99` may cause Vulkan allocation failures.
* The auto-launcher detects this and safely limits offload to **12–15 layers**, ensuring stable execution without crashing your graphics driver.

### B. Desktop Freezing on CPU Inference (Tier 4)
* Older scripts allocated 100% of CPU threads, freezing mouse input and background browser automation.
* The updated scripts and detector guarantee **at least 1 to 2 CPU logical cores are reserved** for the operating system and Chrome DevTools MCP.

### C. High-End Workstation (Tier 3) Turbo Mode
* On GPUs with $\ge$ 8 GB VRAM (RTX 3070/4080/4090), you can increase the context size to `4096` tokens to analyze extensive DOM element trees simultaneously:
  ```powershell
  $env:MOONDREAM_CTX = "4096"
  scripts\start-cuda.bat
  ```
* You can also use full unquantized weights (`moondream2-text-model-f16.gguf`) by passing `-Precision F16` to `scripts/download-models.ps1` for marginally higher OCR precision.
