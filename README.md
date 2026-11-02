# Web-Vision: Moondream Vision QA & Web Automation Suite

[![Release: v1.1.0](https://img.shields.io/badge/Release-v1.1.0_Adaptive_Hardware-blueviolet.svg)](https://github.com/Alves404/Web-Vision/releases/latest)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Hardware: Dynamic Auto-Tuning](https://img.shields.io/badge/Hardware-Dynamic_Auto--Tuning-success.svg)](#5-hardware-compatibility-matrix)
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
3. [Installation & Autonomous Setup](#3-installation--autonomous-setup)
4. [Live Automation Workflow](#4-live-automation-workflow)
5. [Hardware Compatibility Matrix](#5-hardware-compatibility-matrix)
6. [Architecture & Documentation](#6-architecture--documentation)
7. [AI-Assisted Engineering Notice](#7-ai-assisted-engineering-notice)
8. [Credits & Authorship](#8-credits--authorship)

---

## 1. What is Web-Vision? (Plain-English Overview)

Think of **Web-Vision** as an intelligent visual co-pilot that sits next to you, opens Google Chrome, reads your screen using its own local eyes, and clicks buttons, radio choices, and input fields on your behalf—while **you watch the entire activity being answered live on your monitor**.

Web-Vision solves a fundamental problem in modern AI browser automation:
* **The Traditional Cloud Bottleneck:** Standard AI agents take high-resolution screenshots and broadcast them to third-party cloud APIs (such as GPT-4o or Claude 3.5 Sonnet). Each screenshot consumes 1,500 to 3,000+ vision tokens. A 50-step end-to-end questionnaire or testing suite easily burns **100,000 to 150,000 cloud tokens** per run, costing substantial API dollars, depleting account quotas, and exposing private mockups.
* **The Web-Vision Web Solution:** We embed an ultra-lightweight vision model (**Moondream 2**, ~1.8B parameters) running **100% locally on your computer's GPU or CPU**. It inspects your viewport in under 0.6 seconds at zero cloud cost, never broadcasts screen captures to external servers, and sends only an ultra-compact (~50 tokens) coordinate action JSON to your cloud assistant (such as **Google Antigravity**).
* **Real Savings:** Achieves **over 95% reduction in cloud token consumption** while unlocking sub-second visual reasoning with strict data confidentiality.

---

## 2. Prerequisites & System Requirements

To run Web-Vision seamlessly on your machine, ensure you have:

1. **Google Antigravity IDE (or Antigravity CLI):** The primary AI development environment that coordinates autonomous tasks.
2. **Google Chrome:** Installed in its default system location.
3. **Node.js (version 18 or newer):** Provides the runtime environment for local scripts and the `npx` package runner.
4. **Compatible Hardware:** Any standard modern PC or laptop (the built-in profiler automatically scales to NVIDIA GPUs, AMD Radeon GPUs, Intel Arc/Iris Xe graphics, Apple Silicon Macs, or multi-core CPUs).

---

## 3. Installation & Autonomous Setup

### Step 1: Clone the Repository
Open a terminal in your workspace directory:
```bash
git clone https://github.com/Alves404/Web-Vision.git
cd Web-Vision
```

### Step 2: 1-Click Autonomous Setup (MCP + Engine + Models)
Web-Vision is completely autonomous out-of-the-box. The repository comes pre-bundled with `mcp_config.json`, `.mcp.json`, and `.agents/skills/web-vision/SKILL.md`. Antigravity IDE automatically discovers and loads the Chrome DevTools MCP and Web-Vision agent rules as soon as you open this workspace.

Run the all-in-one setup command:

* **Windows (PowerShell / NPM):**
  ```bash
  npm run setup:all
  ```

* **Linux / macOS:**
  ```bash
  chmod +x scripts/*.sh
  ./scripts/setup-engine.sh
  ./scripts/download-models.sh
  ```

This single command:
1. Verifies and activates Chrome DevTools MCP (`chrome-devtools-mcp@latest`) with zero manual JSON editing.
2. Dynamically detects your hardware (NVIDIA CUDA, AMD/Intel Vulkan, or CPU) and downloads the matching `llama.cpp` inference binary into `engine/`.
3. Downloads the Moondream 2 vision weights into `models/`.

*(You can also run individual steps: `npm run setup:mcp`, `npm run setup:engine`, or `npm run download:models`)*.

### Step 3: Run Pre-Flight Diagnostics (Doctor)
Verify that all prerequisites are correctly installed before starting your first test:
```bash
npm run doctor
```
The diagnostics tool checks:
* Node.js version (v18+)
* Google Chrome installation path
* Chrome DevTools MCP configuration (`mcp_config.json`)
* llama.cpp engine binary in `engine/`
* Model weights in `models/`
* Local server status on port 5001

---

## 4. Live Automation Workflow

Web-Vision coordinates local vision with Antigravity IDE to answer web quizzes, forms, and tests directly on your screen:

1. **Start the Local Vision Server:**
   In a terminal, run:
   ```bash
   npm run start:auto
   ```
   *(On Windows, you can also double-click `scripts\start-auto.bat`)*. The server listens at `http://127.0.0.1:5001`, dynamically tuned to your hardware. Keep this terminal open.

2. **Execute in Antigravity IDE:**
   In the Antigravity IDE chat, instruct the assistant to execute your web task. The agent autonomously:
   * Opens the target URL in a clean **Second Tab (Tab 2)** without login via Chrome DevTools MCP (`new_page` and `select_page`).
   * Queries Moondream 2 locally in ~0.6s at zero cloud token cost.
   * Smoothly scrolls and highlights each choice with a glowing fluorescent green outline (`highlightAndSelect`), clicking choices live on-screen with natural human pacing.
   * Intercepts modals and advances through questions automatically (`advanceWithVisualFeedback`).

### Recommended Prompt Template
Copy and paste this prompt into the Antigravity IDE chat when testing questionnaires, forms, or quizzes:

```text
Act as an Autonomous QA Engineer executing the Web-Vision protocol.
Complete the questionnaire at: [INSERT_URL_HERE]

MANDATORY DIRECTIVES:
1. Open the page in Tab 2 without login and bring it into foreground focus.
2. DO NOT write answers into the chat transcript.
3. For each question: query local Moondream 2 via src/vision-bridge.js, physically click choices using highlightAndSelect so I can watch them selected live, and advance using advanceWithVisualFeedback.
4. Output only concise single-line progress logs per question.
```

---

## 5. Hardware Compatibility Matrix

The engine inspects your hardware on boot (`src/hardware-detector.js`) and auto-selects the optimal tier:

| Performance Tier | Target Hardware | Recommended Backend | GPU Layer Offload | Safe CPU Threads | Average Latency |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Tier 1: Entry / Integrated** | Intel UHD/Iris, AMD Vega, GPUs $\le$ 2GB VRAM, 8GB RAM | Vulkan / CPU Adaptive | **10–18 layers** | 2–3 threads | ~0.9s–1.4s |
| **Tier 2: Mainstream** | GTX 1060/1650, RX 550/580, RTX 3050, Apple M1/M2 base | Vulkan / CUDA | **99 layers** (Full) | 4–6 threads | ~0.4s–0.7s |
| **Tier 3: Pro / Workstation** | RTX 3060/4060/4070/4080/4090, Apple M Pro/Max | CUDA / Metal | **99 layers** (Turbo) | Up to 12 threads | ~0.2s–0.4s |
| **Tier 4: CPU Fallback / VM** | Multi-core CPU without dedicated GPU, Docker, VMs | CPU Multi-Threading | **0 layers** (CPU) | Capped budget | ~1.8s–3.2s |

To inspect your calculated hardware parameters without starting the server:
```bash
npm run detect
```
For deep benchmarks and configuration details, see [`docs/HARDWARE_SETUP.md`](docs/HARDWARE_SETUP.md).

---

## 6. Architecture & Documentation

### Token-Reduction Architecture
Instead of sending 2,500-token screenshots to cloud LLM APIs, Web-Vision analyzes the viewport locally on your GPU/CPU with Moondream 2 (0 cloud tokens) and passes an ultra-compact ~50-token coordinate action to Antigravity IDE, achieving **>95% token savings**.

```text
[ Viewport Screenshot ] ──> [ Local Moondream 2 (0 tokens) ] ──> [ JSON Action (~50 tokens) ] ──> [ Antigravity IDE ]
```

### Deep Dive Documentation
* [**Antigravity Integration Protocol**](docs/ANTIGRAVITY_INTEGRATION.md): Autonomous agent rules, Tab 2 orchestration, MCP setup, and prompt design.
* [**QA Automation Playbook**](docs/QA_AUTOMATION_PLAYBOOK.md): Multi-stage questionnaire runners, radio/checkbox handlers, modal confirmations, and live visual feedback.
* [**Hardware Setup & Profiles**](docs/HARDWARE_SETUP.md): Detailed tier breakdowns, manual flag overrides, and GPU driver setup.

---

## 7. AI-Assisted Engineering Notice

<p align="center">
  <img src="https://img.shields.io/badge/AI--Assisted-Google_Antigravity-4285F4?style=for-the-badge&logo=google" alt="Google Antigravity">
</p>

The token-reduction architecture, DOM-fusion synchronization bridge, multi-tier adaptive hardware matrix, and automated installation suite in this repository were engineered through pair programming between the repository author and **Google Antigravity**.

---

## 8. Credits & Authorship

* **Author & Maintainer:** Joao Vitor Alves — **Google Student Ambassador 2026** — [github.com/Alves404](https://github.com/Alves404) (`@Alves404`)
* **Project Repository:** [github.com/Alves404/Web-Vision](https://github.com/Alves404/Web-Vision)
* **Underlying Vision Model:** [Moondream 2](https://github.com/vikhyat/moondream) by Vikhyat Korrapati (Apache 2.0)
* **Local Inference Engine:** [llama.cpp](https://github.com/ggml-org/llama.cpp) by Georgi Gerganov (MIT)
* **License:** Apache License 2.0. See [LICENSE](LICENSE) for details.
