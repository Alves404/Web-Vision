# Web-Vision: Moondream Vision QA & Web Automation Suite

[![Release: v1.1.2](https://img.shields.io/badge/Release-v1.1.2_Latency_Optimized-blueviolet.svg)](https://github.com/Alves404/Web-Vision/releases/latest)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Hardware: Dynamic Auto-Tuning](https://img.shields.io/badge/Hardware-Dynamic_Auto--Tuning-success.svg)](docs/HARDWARE_SETUP.md)
[![Engine: llama.cpp Vulkan / CUDA / CPU](https://img.shields.io/badge/Engine-llama.cpp_Vulkan_%7C_CUDA_%7C_CPU-success.svg)](https://github.com/ggml-org/llama.cpp)
[![Model: Moondream 2](https://img.shields.io/badge/Model-Moondream_2_(1.8B)-orange.svg)](https://github.com/vikhyat/moondream)
[![Stack: Node.js 18+](https://img.shields.io/badge/Stack-Node.js_18+-informational.svg)](src/)

> **A high-speed, hardware-adaptive local visual AI automation bridge and DOM-fusion engine engineered for Quality Assurance (QA) engineers, multi-step web task automation, and autonomous browser agents.**

By offloading computer vision reasoning to a self-hosted **Moondream 2 (1.8B)** model running locally on your hardware (NVIDIA CUDA, AMD/Intel Vulkan, Apple Silicon Metal, or CPU), this suite eliminates expensive cloud screenshot uploads, guarantees 100% on-premises data privacy, and reduces cloud agent token consumption by **over 95%**.

**New in v1.1.2:**
* **Sub-Second Vision Latency & HTTP Keep-Alive** (`src/vision-bridge.js`): Lean 75-token generation budget, greedy decoding, and connection pooling bring warm inference response times down to **~800ms**.
* **Semantic DOM Interpretation & Smart Label Binding** (`src/dom-extractor.js`): Automatically maps radio and checkbox inputs to their true `<label>` text, filters navigational noise, and formats dense single-line prompts (~65% fewer prompt tokens).
* **Guaranteed Live Foreground Execution**: Pre-configured with `--headless=false`, `--chrome-arg=--start-maximized`, and explicit `bringToFront: true` tab orchestration.

---

## Direct Download & Documentation

* **Download Starter Package:** [Latest Release](https://github.com/Alves404/Web-Vision/releases/latest)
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
5. [Architecture & Documentation](#5-architecture--documentation)
6. [AI-Assisted Engineering Notice](#6-ai-assisted-engineering-notice)
7. [Credits & Authorship](#7-credits--authorship)

---

## 1. What is Web-Vision? (Plain-English Overview)

Think of **Web-Vision** as an intelligent visual co-pilot that sits next to you, opens Google Chrome in a maximized foreground window on your monitor, reads your screen using its own local eyes, and clicks buttons, radio choices, and input fields on your behalf—while **you watch the entire activity being answered live on your screen**.

Web-Vision solves a fundamental problem in modern AI browser automation:
* **The Traditional Cloud Bottleneck:** Standard AI agents take high-resolution screenshots and broadcast them to third-party cloud APIs (such as GPT-4o or Claude 3.5 Sonnet). Each screenshot consumes 1,500 to 3,000+ vision tokens. A 50-step end-to-end questionnaire or testing suite easily burns **100,000 to 150,000 cloud tokens** per run, costing substantial API dollars, depleting account quotas, and exposing private mockups.
* **The Web-Vision Solution:** We embed an ultra-lightweight vision model (**Moondream 2**, ~1.8B parameters) running **100% locally on your computer's GPU or CPU**. It inspects your viewport in under 0.6 seconds at zero cloud cost, never broadcasts screen captures to external servers, and sends only an ultra-compact (~50 tokens) coordinate action JSON to your cloud assistant (such as **Google Antigravity**).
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

### Step 2: 1-Click Autonomous Setup (MCP + Skill + Engine + Models)
Web-Vision is completely autonomous out-of-the-box. The repository comes pre-bundled with `mcp_config.json`, `.mcp.json`, and `.agents/skills/web-vision/SKILL.md`.

Run the all-in-one setup command:

* **Windows (PowerShell / NPM):**
  ```bash
  npm run setup:all
  ```

* **Linux / macOS:**
  ```bash
  chmod +x scripts/*.sh
  node scripts/setup-mcp.js
  ./scripts/setup-engine.sh
  ./scripts/download-models.sh
  ```

This single command:
1. Configures Chrome DevTools MCP (`chrome-devtools-mcp@latest`) with visible maximized foreground flags (`--headless=false`, `--chrome-arg=--start-maximized`) and syncs the global Antigravity `web-vision` skill (`~/.agents/skills/web-vision/SKILL.md`).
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
* Chrome DevTools MCP foreground configuration (`mcp_config.json`)
* Global Antigravity `web-vision` skill synchronization
* `llama.cpp` engine binary in `engine/`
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
   * Opens the target URL in a visible foreground tab via Chrome DevTools MCP (`new_page({ url, background: false })`) and immediately brings it to the front of your screen (`select_page({ pageId, bringToFront: true })`).
   * Queries Moondream 2 locally in ~0.6s at zero cloud token cost.
   * Smoothly scrolls and highlights each choice with a glowing fluorescent green outline (`highlightAndSelect`), clicking choices live on-screen with natural human pacing.
   * Intercepts modals and advances through questions automatically (`advanceWithVisualFeedback`).

### Recommended Prompt Template (Português — Recomendado)
Copie e cole este prompt no chat do Antigravity IDE para garantir que a janela do Chrome abra visível em primeiro plano na sua tela e você acompanhe tudo ao vivo:

```text
Atue como Piloto de Automação Visual executando o protocolo Web-Vision.
Complete o questionário na URL: [INSIRA_A_URL_AQUI]

DIRETIVAS OBRIGATÓRIAS DE VISIBILIDADE EM PRIMEIRO PLANO:
1. É PROIBIDO rodar em modo oculto, headless ou em segundo plano.
2. Abra a página usando `new_page({ url: "...", background: false })` e, IMEDIATAMENTE em seguida, execute `select_page({ pageId, bringToFront: true })` para trazer a aba e a janela do Chrome para a frente da minha tela.
3. NÃO escreva as respostas ou gabarito no chat.
4. Injete `src/qa-task-runner.js` e `src/dom-extractor.js` na aba ativa e, para cada questão:
   - Consulte o Moondream 2 local via `node src/vision-bridge.js`.
   - Clique fisicamente na alternativa na tela usando `window.highlightAndSelect` (com contorno verde fluorescente) para que eu assista à marcação ao vivo no monitor.
   - Avance usando `window.advanceWithVisualFeedback`.
5. Envie apenas logs curtos de 1 linha no chat por questão respondida.
```

### Recommended Prompt Template (English)
```text
Act as an Autonomous QA Engineer executing the Web-Vision protocol.
Complete the questionnaire at: [INSERT_URL_HERE]

MANDATORY FOREGROUND VISIBILITY DIRECTIVES:
1. NEVER run in headless mode or in the background. The browser window and tab MUST be visible on my monitor.
2. Open the page using `new_page({ url: "...", background: false })` and IMMEDIATELY call `select_page({ pageId, bringToFront: true })` to bring the tab and Chrome window to the foreground.
3. DO NOT write answers or answer keys into the chat transcript.
4. Inject `src/qa-task-runner.js` and `src/dom-extractor.js` into the active page and, for each question:
   - Query local Moondream 2 via `node src/vision-bridge.js`.
   - Physically click choices on-screen using `window.highlightAndSelect` so I can watch them selected live.
   - Advance using `window.advanceWithVisualFeedback`.
5. Output only concise single-line progress logs per question.
```

---
## 5. Architecture & Documentation

### Token-Reduction Architecture
Instead of sending 2,500-token screenshots to cloud LLM APIs, Web-Vision analyzes the viewport locally on your GPU/CPU with Moondream 2 (0 cloud tokens) and passes an ultra-compact ~50-token coordinate action to Antigravity IDE, achieving **>95% token savings**.

```text
[ Viewport Screenshot ] ──> [ Local Moondream 2 (0 tokens) ] ──> [ JSON Action (~50 tokens) ] ──> [ Antigravity IDE ]
```

### Deep Dive Documentation
* [**Antigravity Integration Protocol**](docs/ANTIGRAVITY_INTEGRATION.md): Autonomous agent rules, foreground tab orchestration, MCP setup, and prompt design.
* [**QA Automation Playbook**](docs/QA_AUTOMATION_PLAYBOOK.md): Multi-stage questionnaire runners, radio/checkbox handlers, modal confirmations, and live visual feedback.
* [**Hardware Setup & Profiles**](docs/HARDWARE_SETUP.md): Detailed tier breakdowns, manual flag overrides, and GPU driver setup.

---

## 6. AI-Assisted Engineering Notice

<p align="center">
  <img src="https://img.shields.io/badge/AI--Assisted-Google_Antigravity-4285F4?style=for-the-badge&logo=google" alt="Google Antigravity">
</p>

The token-reduction architecture, DOM-fusion synchronization bridge, multi-tier adaptive hardware matrix, and automated installation suite in this repository were engineered through pair programming between the repository author and **Google Antigravity**.

---

## 7. Credits & Authorship

* **Author & Maintainer:** Joao Vitor Alves — **Google Student Ambassador 2026** — [github.com/Alves404](https://github.com/Alves404) (`@Alves404`)
* **Project Repository:** [github.com/Alves404/Web-Vision](https://github.com/Alves404/Web-Vision)
* **Underlying Vision Model:** [Moondream 2](https://github.com/vikhyat/moondream) by Vikhyat Korrapati (Apache 2.0)
* **Local Inference Engine:** [llama.cpp](https://github.com/ggml-org/llama.cpp) by Georgi Gerganov (MIT)
* **License:** Apache License 2.0. See [LICENSE](LICENSE) for details.
