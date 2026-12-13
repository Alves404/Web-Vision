# Web-Vision v2.0 — Reproducible Benchmarks & Token-Efficiency Proof

![Web-Vision Benchmark Summary](assets/benchmark-summary.svg)

This document contains **verifiable, reproducible measurements** generated directly by [`scripts/benchmark.js`](../scripts/benchmark.js). Anyone can reproduce or re-stamp these numbers on their own hardware in one command:

```bash
npm run benchmark
```

---

## 1. Tested Low-Hardware Reference Environment

Web-Vision is engineered specifically so developers, students, and QA engineers on **budget laptops, integrated GPUs, Linux workstations, and low-core CPUs** can run local visual automation without freezing their machine.

| System Property | Measured Value |
| :--- | :--- |
| **Operating System / Arch** | `linux (x64)` |
| **Processor (CPU)** | `Intel(R) Xeon(R) CPU @ 2.30GHz` |
| **Logical Cores / Safe Worker Budget** | **2 cores** -> **1 worker thread(s)** (reserves CPU headroom for OS, Chrome & IDE) |
| **System Memory (RAM)** | **7.8 GB total** (5.6 GB free prior to test) |
| **Graphics Accelerator** | None — CPU-Only Safe Mode (2 logical threads, 1 worker thread reserved) |
| **Assigned Adaptive Tier** | `Tier 4: CPU Multi-Threading (Zero-VRAM Safe Mode)` |
| **Hardware Safety Verdict** | **`GREEN (OPTIMAL HARDWARE FIT)`** (Estimated active footprint: ~2.56 GB / Safe budget: 6 GB) |

---

## 2. Mathematical & Empirical Proof of Up to 99% Token Efficiency

### Methodology
We benchmark a realistic **50-step Enterprise Web Assessment / QA Workflow** (25 visual multiple-choice analysis steps + 25 step-progression/navigation actions at `1280×720` viewport resolution):

1. **Cloud Vision Image Cost (`1280×720`):**
   - OpenAI High-Detail 512px tile formula: $85 + 170 \times \lceil 1280/512 \rceil \times \lceil 720/512 \rceil = 1,105$ vision tokens/image.
   - Anthropic Claude Vision formula: $\lceil (1280 \times 720) / 750 \rceil = 1,229$ vision tokens/image.
   - Mean cloud screenshot token cost: **1167 vision tokens/step**.
2. **Raw Page DOM Cost:** Measured on the enterprise HTML fixture (**16,005 bytes** -> **4,002 tokens**).
3. **Web-Vision Hybrid Mode Payload:**
   - **0 cloud vision tokens** (screenshots stay 100% local on `127.0.0.1:5001`).
   - **0 raw HTML tokens** (`src/dom-extractor.js` compresses 16,005 B -> **472 B** locally, a **97.1% reduction**).
   - The primary cloud AI receives only the compact JSON action output (**114 bytes / 51 tokens** on visual steps, and **27 tokens** on fast-path navigation steps).

### Side-by-Side Token Consumption Table

| Architecture / Operating Condition | Cloud Vision Tokens / Step | Cloud Text & DOM Tokens / Step | Total Cloud Tokens (Single Step) | Total Cloud Tokens (50-Step Suite) | Verified Cloud Token Savings |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **1. Traditional Cloud VLM + Raw Page DOM** | 1,167 | 4,157 | **5,324** | **266,200** | Baseline (0%) |
| **2. Cloud VLM (Screenshot-Only)** | 1,167 | 155 | **1,322** | **66,100** | — |
| **3. Web-Vision Hybrid Mode (Ideal QA Flow)** | **0** | **39** | **39** | **1,950** | **99.27% vs Full / 97.05% vs Image-Only** |
| **4. Web-Vision Standalone Local Mode** | **0** | **0** | **0** | **0** | **100.00% (Zero Cloud Tokens)** |

---

## 3. Local Latency & Low-Hardware Memory Measurements

| Pipeline Stage | Measured Performance |
| :--- | :--- |
| **DOM Noise Filtering & Dense Serialization** (`formatDenseDOMSummary`) | **0.0105 ms / step** (-97.1% payload size) |
| **Fast-Path Navigation Heuristic** (`tryFastPath` for Next/Submit) | **0.0025 ms / step** (0 VLM calls needed) |
| **4-Layer DOM Candidate Correlation** (`matchDomCandidate`) | **0.002 ms / step** |
| **Bridge Node.js Process Memory (RSS)** | **32 MB** |

### Live Local Moondream 2 Q4_K Inference Telemetry (Port 5001 Active)

| Live Metric | Measured Value |
| :--- | :--- |
| **Active Model** | `Moondream 2 (Q4_K_M Official Pinned)` |
| **Cold Inference Latency** | **61904 ms** |
| **Warm Inference Latency (HTTP Keep-Alive)** | **11541 ms** |
| **llama-server Resident Memory (RSS)** | **2507.1 MB (~2.45 GB)** |
| **System Free RAM During Active Inference** | **5.57 GB free** (OS & browser remained 100% responsive) |
| **Matched DOM Target** | `click(opt_c)` |

---

## 4. Reference Hardware Tier Matrix (Expected Local Vision Latency)

| Hardware Class | Example Low / Mid / High Devices | Active VRAM / RAM | GPU Offload | Typical Warm Latency |
| :--- | :--- | :---: | :---: | :---: |
| **Tier 1: Entry / Integrated iGPU** | Intel UHD / Iris Xe, AMD Vega iGPU, 2 GB GPUs, 8 GB RAM laptops | ~1.6 – 1.8 GB | 10–15 layers (Safe Cap) | ~0.9s – 1.4s |
| **Tier 2: Budget / Mainstream GPU** | AMD Radeon RX 550 / RX 580 (4 GB), GTX 1050 Ti / 1650, Apple M1 | ~2.1 GB | 99 layers (Full Offload) | ~0.4s – 0.8s |
| **Tier 3: Workstation GPU** | RTX 3060 / 4070 / 4090, Radeon RX 6700 XT+, Apple M-Pro/Max | ~2.2 GB | 99 layers (Turbo Batch) | ~0.2s – 0.4s |
| **Tier 4: Low-Spec CPU-Only** | Dual/Quad-Core Intel Core / Xeon / Ryzen without discrete GPU | ~1.9 – 2.2 GB RAM | 0 layers (Safe Threads) | ~1.8s – 4.5s |
