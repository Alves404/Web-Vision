# Hardware Setup, Linux/Windows/macOS Support & Safety Guardrails

## 1. Ultra-Low Hardware Footprint Philosophy

Web-Vision pins its default vision stack to **Moondream 2 (`Q4_K_M`)**, an ~1.86B-parameter vision-language model whose combined quantized text weights (`~877 MB`) and multimodal vision projector (`~868 MB`) occupy **~1.63 GB on disk** and require **less than 2.2 GB of active RAM or VRAM** at runtime.

To guarantee a crash-free, responsive desktop across everything from **dual-core CPU-only Linux laptops** to **24 GB NVIDIA RTX workstations**, Web-Vision combines two layers of protection:
1. **4-Tier Adaptive Hardware Profiler** (`src/hardware-detector.js`)
2. **Hardware Safety Traffic Light Verifier** (`src/model-manager.js`)

```mermaid
flowchart TD
    Host["Host Machine (Linux / Windows / macOS)"] --> Detector["Hardware Detector\nsrc/hardware-detector.js"]
    Detector --> GPU["Cross-Platform GPU & VRAM Probe\nnvidia-smi | Linux sysfs DRM | Win64 qwMemorySize | Metal"]
    Detector --> CPU["CPU & RAM Reserve Calculator\nReserves 1-2 CPU cores + 1.8-3.2 GB OS RAM"]
    GPU & CPU --> Safety{"Hardware Safety Traffic Light\nsrc/model-manager.js"}
    Safety -->|Fits Comfortably| Green["GREEN: Optimal Acceleration"]
    Safety -->|Tight VRAM/RAM| Yellow["YELLOW: Auto-Throttled Layers, Context & Threads"]
    Safety -->|Risk of PC Freeze| Red["RED: Blocked by Default\n(Recommends Moondream 2 Q4_K | --force Override)"]
```

---

## 2. Cross-Platform Hardware Detection Enhancements (v2.0)

* **Linux (`x64` & `arm64`):**
  * Queries `nvidia-smi` for NVIDIA CUDA devices.
  * Reads `/sys/class/drm/card*/device/mem_info_vram_total` and PCI vendor IDs directly from the Linux kernel DRM subsystem for accurate AMD Radeon and Intel Arc discrete VRAM detection—filtering out virtual KVM/QEMU/VirtIO display adapters automatically.
  * Downloads official pre-built Linux tarballs (`ubuntu-x64`, `ubuntu-vulkan-x64`, `ubuntu-cuda-12.x-x64`, `ubuntu-arm64`) and configures `LD_LIBRARY_PATH` automatically.
* **Windows (`x64` & `arm64`):**
  * Queries `nvidia-smi` and 64-bit Windows Registry `HardwareInformation.qwMemorySize` alongside CIM/WMI, overcoming the legacy 32-bit 4 GB `AdapterRAM` cap on 6 GB–24 GB AMD Radeon and Intel Arc GPUs.
* **macOS (Apple Silicon & Intel):**
  * Queries `system_profiler SPDisplaysDataType`, scales unified memory budgets safely (`65%` ceiling on M1/M2/M3/M4), and downloads native `macos-arm64` / `macos-x64` Metal builds (with Homebrew fallback).

---

## 3. Adaptive Tier Matrix

| Performance Tier | Target Hardware | Selected Backend | Active Memory | GPU Layer Offload | Reserved CPU Headroom | Context Window |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: |
| **Tier 1: Entry / Integrated** | Intel UHD / Iris Xe, AMD Vega iGPU, 2 GB GPUs, 8 GB RAM laptops | Vulkan / Adaptive | ~1.6 – 1.8 GB | **10–15 layers** *(prevents GPU OOM)* | `<= 60%` of cores (`1–4` threads) | 1024 – 1536 |
| **Tier 2: Mainstream GPU** | AMD RX 550 / 580 (4 GB), GTX 1050 Ti / 1650 / 1660, RTX 3050, Apple M1 | Vulkan / CUDA / Metal | ~2.1 GB | **99 layers** *(full GPU offload)* | `cores - 2` (`2–6` threads) | 2048 |
| **Tier 3: Workstation GPU** | RTX 3060 / 4070 / 4080 / 4090 (8–24 GB), RX 6700 XT+, Apple M-Pro/Max | CUDA / Vulkan / Metal | ~2.2 GB | **99 layers** *(Turbo Batch 1024)* | `cores - 2` (up to `12` threads) | 4096 |
| **Tier 4: CPU-Only Safe Mode** | Laptops, Linux desktops, or VMs without discrete GPUs | CPU Multi-Threading | ~1.9 – 2.2 GB RAM | **0 layers** | `cores - 2` or `cores - 1` | 1024 – 1536 |

---

## 4. Hardware Safety Traffic Light (Custom BYOM Protection)

When a user selects a custom GGUF model via download link, Hugging Face repository, or local directory inside `npm start` (`/setup` or `/model`), Web-Vision calculates the runtime memory footprint before downloading or launching:

$$\text{EstimatedRuntimeGB} = (\text{ModelGB} + \text{ProjectorGB}) \times 1.18 + 0.55\text{ GB}$$

* **GREEN (Optimal Fit):** Fits comfortably inside available GPU VRAM or `< 68%` of safe RAM headroom (which always reserves `1.8 GB – 3.2 GB` strictly for your OS, Chrome browser, and AI Coding IDE).
* **YELLOW (Auto-Throttled):** Fits within safe hardware capacity, so Web-Vision automatically dials back `--gpu-layers`, reduces `--ctx-size` (`1024–1536`), and caps `--threads` so mouse movement and browser tabs remain completely smooth.
* **RED (Blocked by Default):** Model exceeds safe RAM/VRAM reserves or risks starving a low-core CPU. Web-Vision blocks execution by default and offers a 1-key switch back to the **Official Pinned Moondream 2 Q4_K** stack. Power users who intentionally want to run swap-backed or experimental configurations can override by typing `FORCE` in the panel or passing `--force` on the command line.

---

## 5. Cross-Platform CLI Commands

```bash
# Inspect detected GPU, CPU, RAM, and Safety Traffic Light verdict
npm run detect

# Install matching hardware-accelerated llama.cpp engine (Linux / macOS / Windows)
npm run setup:engine

# Download pinned official Moondream 2 Q4_K stack
npm run download:models

# Launch interactive agy-style control panel
npm start

# Launch local vision server directly with dynamic hardware tuning
npm run start:auto
```
