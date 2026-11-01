# Moondream Vision QA & Web Automation Suite

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Engine: llama.cpp Vulkan & CUDA](https://img.shields.io/badge/Engine-llama.cpp_Vulkan_%7C_CUDA-success.svg)](https://github.com/ggerganov/llama.cpp)
[![Model: Moondream 2](https://img.shields.io/badge/Model-Moondream_2_(1.8B)-orange.svg)](https://github.com/vikhyat/moondream)
[![Cloud Token Savings: >95%](https://img.shields.io/badge/Cloud_Token_Savings->95%-brightgreen.svg)](#1-the-token-explosion-problem--solution)
[![Stack: Node.js 18+](https://img.shields.io/badge/Stack-Node.js_18+-informational.svg)](src/)

> **A high-speed, local visual AI automation bridge and DOM-fusion engine engineered for Quality Assurance (QA) engineers, multi-step web task automation, and autonomous browser agents.**

By offloading computer vision reasoning to a self-hosted **Moondream 2 (1.8B)** model running locally on your GPU (AMD Vulkan, NVIDIA CUDA, or CPU), this suite eliminates expensive cloud screenshot uploads, guarantees 100% on-premises data privacy, and reduces cloud agent token consumption by **over 95%**.

---

## Direct Download & Documentation

* **Download Starter Package (v1.0.0 ZIP):** [moondream-vision-qa-v1.0.0.zip](https://github.com/Alves404/moondream-vision-qa/releases/latest)
* **AI Agent Integration Protocol:** [`docs/ANTIGRAVITY_INTEGRATION.md`](docs/ANTIGRAVITY_INTEGRATION.md)
* **QA & Questionnaire Playbook:** [`docs/QA_AUTOMATION_PLAYBOOK.md`](docs/QA_AUTOMATION_PLAYBOOK.md)
* **Hardware Profiles & Benchmarks:** [`docs/HARDWARE_SETUP.md`](docs/HARDWARE_SETUP.md)

---

## Table of Contents

1. [The Token Explosion Problem & Solution](#1-the-token-explosion-problem--solution)
2. [Architecture Overview](#2-architecture-overview)
3. [Key Features](#3-key-features)
4. [Hardware Compatibility Matrix](#4-hardware-compatibility-matrix)
5. [Quickstart Guide](#5-quickstart-guide)
6. [Teaching Antigravity & AI Agents](#6-teaching-antigravity--ai-agents)
7. [Enterprise QA & Questionnaire Automation](#7-enterprise-qa--questionnaire-automation)
8. [AI-Assisted Engineering Notice](#8-ai-assisted-engineering-notice)
9. [Credits & Authorship](#9-credits--authorship)

---

## 1. The Token Explosion Problem & Solution

Automating browser workflows with modern multimodal cloud LLMs (GPT-4o, Claude 3.5 Sonnet, Gemini Pro) introduces two severe bottlenecks:

1. **Massive Cloud Token Consumption:**  
   Sending high-resolution screenshots (`1920x1080` or `1280x720`) consumes **1,000 to 3,000+ vision tokens per screen**. A 50-step end-to-end QA flow or complex questionnaire can easily burn **100,000 to 150,000 cloud tokens** per run, rapidly depleting team quotas and incurring steep API bills.
2. **Confidentiality & Privacy Concerns:**  
   Internal staging portals, proprietary corporate applications, and pre-release UI mockups cannot be broadcast to third-party cloud vision endpoints without violating compliance guidelines.

### The Solution: Edge Vision with DOM-Fusion
This project places an ultra-lightweight vision model (**Moondream 2**, ~1.8B parameters quantized to `Q4_K_M`) directly on the local machine:
* **Screenshots are processed locally** inside the GPU's VRAM in **~0.6 seconds** at **zero token cost**.
* The local engine fuses computer vision with a lightweight snapshot of interactive DOM elements (buttons, inputs, links).
* The cloud assistant (such as **Google Antigravity**) only receives an ultra-compact JSON action payload (**~50 tokens**) specifying the exact target element and `(x, y)` click coordinates.

```text
Traditional Cloud VLM Flow:
[ Browser Screenshot (2,500 tokens) ] ──────> [ Cloud LLM API ($$$) ] ──────> [ Action ]

Moondream Token-Saver Architecture:
[ Browser Screenshot ] ──> [ Local Moondream GPU (0 tokens) ] ──> [ JSON Action (~50 tokens) ] ──> [ Antigravity ]
                                                                     (>95% Token Savings)
```

---

## 2. Architecture Overview

```mermaid
flowchart TD
    subgraph BrowserEnvironment ["Browser / QA Environment"]
        WebPage["Target Web App / Portal / Form"]
        DevTools["Chrome DevTools Protocol (CDP)"]
    end

    subgraph LocalMachine ["Local Workstation (Zero Cloud Cost)"]
        Screenshot["Local Viewport Snapshot (.png)"]
        DomExtractor["Compact DOM Scanner (dom-extractor.js)"]
        VisionBridge["Vision & DOM Bridge (src/vision-bridge.js)"]
        Moondream["Moondream 2 Local Server (127.0.0.1:5001)"]
    end

    subgraph AgentCloud ["AI Agent Layer"]
        Antigravity["Antigravity / AI Agent"]
    end

    WebPage -->|take_screenshot| Screenshot
    WebPage -->|evaluate_script| DomExtractor
    Screenshot & DomExtractor --> VisionBridge
    VisionBridge <-->|Zero-Token Vision Query| Moondream
    VisionBridge -->|Structured Action JSON (~50 tokens)| Antigravity
    Antigravity -->|Execute Action (click / fill)| DevTools
    DevTools --> WebPage

    style Moondream fill:#1b4332,stroke:#40916c,stroke-width:2px,color:#fff
    style VisionBridge fill:#3d0066,stroke:#7b2cbf,stroke-width:2px,color:#fff
    style Antigravity fill:#0d3b66,stroke:#0077b6,stroke-width:2px,color:#fff
```

---

## 3. Key Features

* **Sub-Second Local Vision Inference:** Delivers answers and coordinates in under 800ms using GPU hardware acceleration.
* **Universal DOM-to-Vision Correlation:** Seamlessly matches visual descriptions ("Submit Form button in bottom-right") to real DOM client bounding boxes.
* **Low VRAM Footprint:** Uses less than **2.2 GB of VRAM**, enabling full GPU acceleration even on budget GPUs (AMD Radeon RX 550 4GB, NVIDIA GTX 1050/1650, or integrated GPUs).
* **Cross-Platform Launchers:** One-click batch and shell scripts for AMD Vulkan, NVIDIA CUDA, and CPU fallback.
* **Autonomous Agent Ready:** Built with explicit instruction protocols designed for Google Antigravity, Claude, and developer agents.

---

## 4. Hardware Compatibility Matrix

| Hardware Type | Recommended Launcher | Acceleration Backend | VRAM Required | Average Latency |
| :--- | :--- | :--- | :--- | :--- |
| **AMD Radeon (RX 550, RX 580, Vega, Navi)** | `scripts/start-vulkan.bat` | Vulkan (`ggml-vulkan.dll`) | ~2.1 GB | ~0.7s |
| **NVIDIA GeForce (GTX 1060+, RTX 20/30/40)** | `scripts/start-cuda.bat` | CUDA (`ggml-cuda.dll`) | ~2.0 GB | ~0.4s |
| **Intel Arc / Iris Xe** | `scripts/start-vulkan.bat` | Vulkan | ~2.2 GB | ~0.9s |
| **CPU Only (Intel Core / AMD Ryzen)** | `scripts/start-cpu.bat` | AVX2 Multi-threading | ~2.5 GB RAM | ~2.2s |

---

## 5. Quickstart Guide

### 1. Clone & Download Dependencies
```bash
git clone https://github.com/Alves404/moondream-vision-qa.git
cd moondream-vision-qa
```

### 2. Download Model Weights (1-Click)
Run the automated downloader to fetch the quantized weights into `models/`:
* **Windows (PowerShell):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts\download-models.ps1
  ```
* **Linux / macOS:**
  ```bash
  chmod +x scripts/download-models.sh
  ./scripts/download-models.sh
  ```

### 3. Start Local Vision Server
Start the server matching your GPU hardware:
```cmd
scripts\start-vulkan.bat
```
*(The local OpenAI-compatible API will listen on `http://127.0.0.1:5001/v1/chat/completions`)*

### 4. Run an Inspection Test
```bash
node src/vision-bridge.js "sample_screen.png" "Find the login button and state coordinates"
```

---

## 6. Teaching Antigravity & AI Agents

When pairing with **Google Antigravity** or another AI coding assistant, direct the agent to read [`docs/ANTIGRAVITY_INTEGRATION.md`](docs/ANTIGRAVITY_INTEGRATION.md).

The agent will autonomously:
1. Capture screenshots via Chrome DevTools MCP (`take_screenshot`).
2. Run compact DOM extraction via `evaluate_script`.
3. Call `src/vision-bridge.js` to get coordinate-accurate actions with zero cloud image token consumption.
4. Execute actions with sub-millisecond precision.

---

## 7. Enterprise QA & Questionnaire Automation

For full end-to-end QA suites, survey testing, dynamic LMS platforms, and certification exam validation, refer to:
* [`docs/QA_AUTOMATION_PLAYBOOK.md`](docs/QA_AUTOMATION_PLAYBOOK.md)

It contains production-tested patterns for:
* Multi-stage questionnaire runners.
* Radio and checkbox state synchronizers.
* Dynamic step progression and modal confirmation interceptors.

---

## 8. AI-Assisted Engineering Notice

<p align="center">
  <img src="https://img.shields.io/badge/AI--Assisted-Google_Antigravity-4285F4?style=for-the-badge&logo=google" alt="Google Antigravity">
</p>

The token-reduction architecture, DOM-fusion synchronization bridge, multi-platform hardware profiles, and enterprise documentation in this repository were engineered through pair programming between the repository author and **Google Antigravity**.

---

## 9. Credits & Authorship

* **Author & Maintainer:** Joao Vitor Alves — **Google Student Ambassador 2026** — [github.com/Alves404](https://github.com/Alves404) (`@Alves404`)
* **Project Repository:** [github.com/Alves404/moondream-vision-qa](https://github.com/Alves404/moondream-vision-qa)
* **Underlying Vision Model:** [Moondream 2](https://github.com/vikhyat/moondream) by Vikhyat Korrapati (Apache 2.0)
* **Local Inference Engine:** [llama.cpp](https://github.com/ggerganov/llama.cpp) by Georgi Gerganov (MIT)
* **License:** Apache License 2.0. See [LICENSE](LICENSE) for details.
