# Web-Vision: Moondream Vision QA & Web Automation Suite

[![Release: v1.1.0](https://img.shields.io/badge/Release-v1.1.0_Adaptive_Hardware-blueviolet.svg)](https://github.com/Alves404/Web-Vision/releases/latest)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Hardware: Dynamic Auto-Tuning](https://img.shields.io/badge/Hardware-Dynamic_Auto--Tuning-success.svg)](#4-hardware-compatibility-matrix)
[![Engine: llama.cpp Vulkan / CUDA / CPU](https://img.shields.io/badge/Engine-llama.cpp_Vulkan_%7C_CUDA_%7C_CPU-success.svg)](https://github.com/ggml-org/llama.cpp)
[![Model: Moondream 2](https://img.shields.io/badge/Model-Moondream_2_(1.8B)-orange.svg)](https://github.com/vikhyat/moondream)
[![Stack: Node.js 18+](https://img.shields.io/badge/Stack-Node.js_18+-informational.svg)](src/)

> **A high-speed, hardware-adaptive local visual AI automation bridge and DOM-fusion engine engineered for Quality Assurance (QA) engineers, multi-step web task automation, and autonomous browser agents.**

By offloading computer vision reasoning to a self-hosted **Moondream 2 (1.8B)** model running locally on your hardware (NVIDIA CUDA, AMD/Intel Vulkan, Apple Silicon Metal, or CPU), this suite eliminates expensive cloud screenshot uploads, guarantees 100% on-premises data privacy, and reduces cloud agent token consumption by **over 95%**.

**New in v1.1.0:** The engine features a **Dynamic Hardware Profiler** (`src/hardware-detector.js`) that automatically inspects your CPU, RAM, GPU vendor, and VRAM to dynamically tune GPU layer offloading, context window size, and CPU thread budgets—preventing out-of-memory (OOM) crashes on budget machines and unlocking maximum performance on workstations.

---

## Direct Download & Documentation

* **Download Starter Package (v1.1.0 ZIP):** [web-vision-v1.1.0.zip](https://github.com/Alves404/Web-Vision/releases/latest)
* **Release Changelog:** [`CHANGELOG.md`](CHANGELOG.md)
* **AI Agent Integration Protocol:** [`docs/ANTIGRAVITY_INTEGRATION.md`](docs/ANTIGRAVITY_INTEGRATION.md)
* **QA & Questionnaire Playbook:** [`docs/QA_AUTOMATION_PLAYBOOK.md`](docs/QA_AUTOMATION_PLAYBOOK.md)
* **Hardware Profiles & Deep Benchmarks:** [`docs/HARDWARE_SETUP.md`](docs/HARDWARE_SETUP.md)

---

## Table of Contents

1. [What is Web-Vision? (Plain-English Overview)](#1-what-is-web-vision-plain-english-overview)
2. [Prerequisites & System Requirements](#2-prerequisites--system-requirements)
3. [Step-by-Step Installation Guide](#3-step-by-step-installation-guide)
4. [Live Automation Lifecycle in Antigravity IDE](#4-live-automation-lifecycle-in-antigravity-ide)
5. [Hardware Compatibility Matrix (Dynamic Tuning)](#5-hardware-compatibility-matrix-dynamic-tuning)
6. [Architecture & Token-Reduction Engineering](#6-architecture--token-reduction-engineering)
7. [Enterprise QA & Questionnaire Automation](#7-enterprise-qa--questionnaire-automation)
8. [AI-Assisted Engineering Notice](#8-ai-assisted-engineering-notice)
9. [Credits & Authorship](#9-credits--authorship)

---

## 1. What is Web-Vision? (Plain-English Overview)

Think of **Web-Vision** as an intelligent visual co-pilot that sits next to you, opens Google Chrome, reads your screen using its own local eyes, and clicks buttons, radio choices, and input fields on your behalf—while **you watch the entire activity being answered live on your monitor**.

Web-Vision solves a fundamental problem in modern AI browser automation:
* **The Traditional Cloud Bottleneck:** Standard AI agents take high-resolution screenshots and broadcast them to third-party cloud APIs (such as GPT-4o or Claude 3.5 Sonnet). Each screenshot consumes 1,500 to 3,000+ vision tokens. A 50-step end-to-end questionnaire or testing suite easily burns **100,000 to 150,000 cloud tokens** per run, costing substantial API dollars, depleting account quotas, and exposing private mockups.
* **The Web-Vision Edge Solution:** We embed an ultra-lightweight vision model (**Moondream 2**, ~1.8B parameters) running **100% locally on your computer's GPU or CPU**. It inspects your viewport in under 0.6 seconds at zero cloud cost, never broadcasts screen captures to external servers, and sends only an ultra-compact (~50 tokens) coordinate action JSON to your cloud assistant (such as **Google Antigravity**).
* **Real Savings:** Achieves **over 95% reduction in cloud token consumption** while unlocking sub-second visual reasoning with strict data confidentiality.

---

## 2. Prerequisites & System Requirements

To run Web-Vision seamlessly on your machine, ensure you have:

1. **Google Antigravity IDE (or Antigravity CLI):** The primary AI development environment that coordinates autonomous tasks.
2. **Google Chrome:** Installed in its default system location.
3. **Node.js (version 18 or newer):** Provides the runtime environment for local scripts and the `npx` package runner.
4. **Compatible Hardware:** Any standard modern PC or laptop (the built-in profiler automatically scales to NVIDIA GPUs, AMD Radeon GPUs, Intel Arc/Iris Xe graphics, Apple Silicon Macs, or multi-core CPUs).

---

## 3. Step-by-Step Installation Guide

### Step 1: Clone the Repository
Open a terminal in your workspace directory:
```bash
git clone https://github.com/Alves404/Web-Vision.git
cd Web-Vision
```

### Step 2: Configure Chrome DevTools MCP in Antigravity IDE
To enable the Antigravity IDE to open and control browser pages via the Model Context Protocol (MCP), add the official Chrome DevTools MCP configuration into your `mcp_config.json` (or the MCP settings panel in Antigravity IDE):

```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": [
        "-y",
        "chrome-devtools-mcp@latest"
      ]
    }
  }
}
```

> [!NOTE]
> The `-y` flag guarantees that `npx` automatically executes the official `@ChromeDevTools/chrome-devtools-mcp` package without prompting for interactive confirmation.

### Step 3: Automated 1-Click Engine & Model Setup
Install both the matching `llama.cpp` inference binary and Moondream 2 vision weights in a single command:

* **Windows (PowerShell / NPM):**
  ```bash
  npm run setup:all
  ```
  *(Or execute individually: `npm run setup:engine` followed by `npm run download:models`)*

* **Linux / macOS:**
  ```bash
  chmod +x scripts/*.sh
  ./scripts/setup-engine.sh
  ./scripts/download-models.sh
  ```

This automated installer inspects whether your system has NVIDIA (CUDA), AMD/Intel (Vulkan), or CPU hardware, downloads the corresponding pre-built archive from GitHub, extracts it into `engine/`, and downloads the quantized model files into `models/`.

### Step 4: Run Pre-Flight Diagnostics (Doctor)
To verify that all prerequisites are correctly installed before starting your first test, run the diagnostic check:
```bash
npm run doctor
```
The diagnostics tool checks:
* Node.js version (v18+)
* Google Chrome installation path
* llama.cpp engine binary in `engine/`
* Model weights in `models/`
* Local server status on port 5001

---

## 4. Live Automation Lifecycle in Antigravity IDE

### How the Live Process Works (Step-by-Step)

```text
 1. START LOCAL SERVER       2. PROMPT ANTIGRAVITY       3. CHROME OPENS TAB 2       4. LOCAL VISION IN 0.6s     5. LIVE CLICKS ON SCREEN
 [ npm run start:auto ] ──> [ Antigravity IDE ] ───> [ 2nd Clean Tab Focus ] ──> [ Moondream in GPU/RAM ] ──> [ Smooth Scroll & Glow ]
 (Tunes to hardware and      ("Complete the quiz at   (Launches unauthenticated   (Resolves target element    (User watches answers
  listens on port 5001)       portal URL...")          session on monitor)         in 0.6s at 0 cloud cost)    being selected live)
```

1. **Start the Local Vision Server:**
   In a terminal, run:
   ```bash
   npm run start:auto
   ```
   *(On Windows, you can double-click `scripts\start-auto.bat`)*. The adaptive server starts listening at `http://127.0.0.1:5001`. Keep this terminal window open in the background.

2. **Command the Antigravity IDE:**
   In the Antigravity IDE chat, instruct the assistant using the official prompt template below.

3. **Chrome Opens in a Clean Second Tab (Tab 2):**
   Chrome DevTools MCP opens a dedicated, isolated Chromium instance with an unauthenticated clean profile (`--no-first-run`, `--no-default-browser-check`). It focuses **Tab 2** directly in the foreground of your screen without touching personal cookies or saved passwords.

4. **Zero-Token Local Vision Reasoning:**
   At each step, Moondream 2 inspects the screen snapshot locally inside your GPU/RAM in ~0.6 seconds and returns the target coordinates to Antigravity.

5. **Live Human-Visible Answering:**
   The assistant uses `highlightAndSelect` from `src/qa-task-runner.js` to smoothly scroll to the question, highlight the selected answer with a **luminous fluorescent green border**, display an on-screen floating status HUD badge (`#web-vision-live-hud`), and click with natural human pacing (350–500ms) so you can watch each choice being selected live.

6. **Automated Step Progression:**
   The assistant clicks "Next / Submit", confirms any intermediate modal dialogs, and advances through the entire questionnaire.

### Official Prompt Template for Antigravity IDE

Copy and paste this prompt into the Antigravity IDE chat when testing questionnaires, forms, or quizzes:

```text
Act as an Autonomous QA Engineer executing the Web-Vision protocol.
Your goal is to complete the questionnaire/quiz located at: [INSERT_URL_HERE]

MANDATORY EXECUTION DIRECTIVES:
1. Open the page in the SECOND TAB (Tab 2) without login using the new_page tool and bring the window to the foreground with select_page.
2. DO NOT write or list the quiz answers in the chat transcript. You are an active QA automation pilot, NOT a text answer key.
3. For each question on screen:
   - Capture state and query src/vision-bridge.js with local Moondream 2 for zero-cloud-token inference.
   - PHYSICALLY click the choice directly in the browser using highlightAndSelect from src/qa-task-runner.js so that I can visually see the option highlighted and selected on my monitor.
   - Advance to the next step using advanceWithVisualFeedback.
4. Repeat the cycle question by question until the questionnaire is finalized and submitted.
5. In the chat, send only concise single-line progress logs (e.g. "[OK] Question 1 answered with Option B. Advancing...").
```

---

## 5. Hardware Compatibility Matrix (Dynamic Tuning)

Unlike static setups, the engine **dynamically inspects your hardware** and tunes layers, CPU threads, and context memory across four performance tiers:

| Performance Tier | Target Hardware | Recommended Backend | GPU Layer Offload | Safe CPU Threads | Context Size | Average Latency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tier 1: Entry / Integrated** *(Adaptive Low-VRAM)* | Intel UHD / Iris Xe, AMD Vega iGPU, GPUs with $\le$ 2GB VRAM, or 8GB RAM laptops | Vulkan / CPU Adaptive | **10 – 18 layers** *(prevents OOM / driver crashes)* | `Math.floor(cores * 0.6)` (max 3-4) | 1024 – 1536 tokens | ~0.9s – 1.4s |
| **Tier 2: Mainstream / Mid-Range** *(Full Offload)* | AMD Radeon RX 550 / RX 580 (4GB), NVIDIA GTX 1060 / 1650 (4-6GB), RTX 2050 / 3050, Apple M1/M2 base | Vulkan (`ggml-vulkan.dll`) / CUDA (`ggml-cuda.dll`) | **99 layers** *(full GPU offload)* | `cores - 2` (4 to 6 threads) | 2048 tokens | ~0.4s – 0.7s |
| **Tier 3: Pro / Workstation** *(High-Throughput Turbo)* | NVIDIA RTX 3060 / 4060 / 4070 / 4080 / 4090 (8GB - 24GB), Radeon 6700XT+, Apple M Pro / Max | CUDA (`ggml-cuda.dll`) / Metal | **99 layers** *(full GPU offload + Turbo Batch)* | `cores - 2` (up to 12 threads) | 4096 tokens *(deep DOM tree analysis)* | ~0.2s – 0.4s |
| **Tier 4: CPU Fallback / VM** *(AVX2 / Multi-Threading)* | Intel Core / AMD Ryzen (no discrete GPU), GitHub Actions, Cloud VMs, Docker | CPU Multi-Threading | **0 layers** *(pure CPU inference)* | Capped budget *(leaves headroom for OS)* | 1536 tokens | ~1.8s – 3.2s |

### Hardware Profiling Command
To inspect the calculated parameters for your specific computer without starting the server, run:
```bash
npm run detect
```

> [!TIP]
> **Desktop Fluidity Guarantee:** On CPU and hybrid runs, the dynamic profiler intentionally reserves 1 to 2 CPU logical cores for the operating system and Chrome DevTools MCP, guaranteeing that mouse movement and desktop responsiveness never lag during visual QA runs.

---

## 6. Architecture & Token-Reduction Engineering

```mermaid
flowchart TD
    subgraph BrowserEnvironment ["Browser Environment (Chrome DevTools MCP)"]
        WebPage["Target Web App / Portal / Form"]
        DevTools["Chrome DevTools Protocol (CDP)"]
    end

    subgraph HardwareAdapter ["Hardware Adaptation Layer (v1.1.0)"]
        Detector["Hardware Profiler (src/hardware-detector.js)"]
        Tiers["Dynamic Tier Classification (Tiers 1 - 4)"]
        Detector --> Tiers
    end

    subgraph LocalMachine ["Local Workstation (Zero Cloud Cost)"]
        Screenshot["Local Viewport Snapshot (.png)"]
        DomExtractor["Compact DOM Scanner (dom-extractor.js)"]
        VisionBridge["Vision & DOM Fusion Bridge (src/vision-bridge.js)"]
        Moondream["Moondream 2 Local Server (127.0.0.1:5001)"]
        Tiers -.->|Dynamically tunes layers, threads & ctx| Moondream
    end

    subgraph AgentCloud ["AI Agent Layer"]
        Antigravity["Google Antigravity IDE / AI Agent"]
    end

    WebPage -->|take_screenshot| Screenshot
    WebPage -->|evaluate_script| DomExtractor
    Screenshot & DomExtractor --> VisionBridge
    VisionBridge <-->|Zero-Token Vision Query| Moondream
    VisionBridge -->|Structured Action JSON (~50 tokens)| Antigravity
    Antigravity -->|Execute Physical Action (click / fill)| DevTools
    DevTools --> WebPage

    style Moondream fill:#1b4332,stroke:#40916c,stroke-width:2px,color:#fff
    style VisionBridge fill:#3d0066,stroke:#7b2cbf,stroke-width:2px,color:#fff
    style Antigravity fill:#0d3b66,stroke:#0077b6,stroke-width:2px,color:#fff
    style HardwareAdapter fill:#2b2d42,stroke:#8d99ae,stroke-width:2px,color:#fff
```

```text
Traditional Cloud VLM Flow:
[ Browser Screenshot (2,500 tokens) ] ──────> [ Cloud LLM API ($$$) ] ──────> [ Action ]

Moondream Token-Saver Architecture:
[ Browser Screenshot ] ──> [ Local Moondream GPU (0 tokens) ] ──> [ JSON Action (~50 tokens) ] ──> [ Antigravity ]
                                                                     (>95% Token Savings)
```

---

## 7. Enterprise QA & Questionnaire Automation

For full end-to-end QA suites, dynamic LMS platforms, and certification exam validation, refer to:
* [`docs/QA_AUTOMATION_PLAYBOOK.md`](docs/QA_AUTOMATION_PLAYBOOK.md)

It contains production-tested patterns for:
* Multi-stage questionnaire runners.
* Radio and checkbox state synchronizers.
* Dynamic step progression and modal confirmation interceptors.
* Smooth scroll visual highlighting (`highlightAndSelect`).

---

## 8. AI-Assisted Engineering Notice

<p align="center">
  <img src="https://img.shields.io/badge/AI--Assisted-Google_Antigravity-4285F4?style=for-the-badge&logo=google" alt="Google Antigravity">
</p>

The token-reduction architecture, DOM-fusion synchronization bridge, multi-tier adaptive hardware matrix, and automated installation suite in this repository were engineered through pair programming between the repository author and **Google Antigravity**.

---

## 9. Credits & Authorship

* **Author & Maintainer:** Joao Vitor Alves — **Google Student Ambassador 2026** — [github.com/Alves404](https://github.com/Alves404) (`@Alves404`)
* **Project Repository:** [github.com/Alves404/Web-Vision](https://github.com/Alves404/Web-Vision)
* **Underlying Vision Model:** [Moondream 2](https://github.com/vikhyat/moondream) by Vikhyat Korrapati (Apache 2.0)
* **Local Inference Engine:** [llama.cpp](https://github.com/ggml-org/llama.cpp) by Georgi Gerganov (MIT)
* **License:** Apache License 2.0. See [LICENSE](LICENSE) for details.
