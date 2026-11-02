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

1. [The Token Explosion Problem & Solution](#1-the-token-explosion-problem--solution)
2. [Architecture Overview](#2-architecture-overview)
3. [Key Features](#3-key-features)
4. [Hardware Compatibility Matrix](#4-hardware-compatibility-matrix)
5. [Quickstart Guide](#5-quickstart-guide)
6. [Teaching Antigravity & AI Agents](#6-teaching-antigravity--ai-agents)
   * [Chrome DevTools MCP no Antigravity IDE (Sessão Limpa Sem Login vs. Com Login)](#chrome-devtools-mcp-no-antigravity-ide-sessão-limpa-sem-login-vs-com-login)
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
* **Screenshots are processed locally** inside GPU VRAM (or RAM) in **~0.4s to 0.9s** at **zero token cost**.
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

    subgraph HardwareAdapter ["Adaptive Hardware Layer (New in v1.1.0)"]
        Detector["Hardware Profiler (src/hardware-detector.js)"]
        Tiers["Dynamic Tier Classification (Tiers 1 - 4)"]
        Detector --> Tiers
    end

    subgraph LocalMachine ["Local Workstation (Zero Cloud Cost)"]
        Screenshot["Local Viewport Snapshot (.png)"]
        DomExtractor["Compact DOM Scanner (dom-extractor.js)"]
        VisionBridge["Vision & DOM Bridge (src/vision-bridge.js)"]
        Moondream["Moondream 2 Local Server (127.0.0.1:5001)"]
        Tiers -.->|Dynamically tunes layers, threads & ctx| Moondream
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
    style HardwareAdapter fill:#2b2d42,stroke:#8d99ae,stroke-width:2px,color:#fff
```

---

## 3. Key Features

* **Dynamic Hardware Auto-Tuning:** Automatically detects your CPU cores, RAM, and GPU VRAM, tuning inference parameters to avoid system lockups or memory exhaustion.
* **Sub-Second Local Vision Inference:** Delivers answers and coordinates in under 800ms using GPU hardware acceleration.
* **Universal DOM-to-Vision Correlation:** Seamlessly matches visual descriptions ("Submit Form button in bottom-right") to real DOM client bounding boxes.
* **Low Memory Footprint:** Runs comfortably in less than **2.2 GB of VRAM**, enabling full GPU acceleration on entry-level GPUs or CPU fallback.
* **1-Click Automated Setup:** Automatically detects your hardware and downloads matching `llama.cpp` binaries (`npm run setup:engine`) and quantized weights (`npm run download:models`).
* **Cross-Platform Launchers:** One-click startup scripts for Windows (`.bat`), Linux, and macOS (`.sh`).
* **Autonomous Agent Ready:** Built with explicit instruction protocols designed for Google Antigravity, Claude, and developer agents.

---

## 4. Hardware Compatibility Matrix

Unlike static configurations, the engine **dynamically adapts** to your host workstation's compute capacity across four distinct performance tiers:

| Performance Tier | Target Hardware | Recommended Backend | GPU Layer Offload | Safe CPU Threads | Context Size | Average Latency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tier 1: Entry / Integrated** *(Adaptive Low-VRAM)* | Intel UHD / Iris Xe, AMD Vega iGPU, GPUs with $\le$ 2GB VRAM, or 8GB RAM laptops | Vulkan / CPU Adaptive | **10 – 18 layers** *(prevents OOM / driver reset)* | `Math.floor(cores * 0.6)` (max 3-4) | 1024 – 1536 tokens | ~0.9s – 1.4s |
| **Tier 2: Mainstream / Mid-Range** *(Full Offload)* | AMD Radeon RX 550 / RX 580 (4GB), NVIDIA GTX 1060 / 1650 (4-6GB), RTX 2050 / 3050, Apple M1/M2 base | Vulkan (`ggml-vulkan.dll`) / CUDA (`ggml-cuda.dll`) | **99 layers** *(full GPU offload)* | `cores - 2` (4 to 6 threads) | 2048 tokens | ~0.4s – 0.7s |
| **Tier 3: Pro / Workstation** *(High-Throughput Turbo)* | NVIDIA RTX 3060 / 4060 / 4070 / 4080 / 4090 (8GB - 24GB), Radeon 6700XT+, Apple M Pro / Max | CUDA (`ggml-cuda.dll`) / Metal | **99 layers** *(full GPU offload + Turbo Batch)* | `cores - 2` (up to 12 threads) | 4096 tokens *(deep DOM analysis)* | ~0.2s – 0.4s |
| **Tier 4: CPU Fallback / VM** *(AVX2 / Multi-Threading)* | Intel Core / AMD Ryzen (no discrete GPU), GitHub Actions, Cloud VMs, Docker | CPU Multi-Threading | **0 layers** *(pure CPU inference)* | Capped budget *(leaves headroom for OS)* | 1536 tokens | ~1.8s – 3.2s |

### Hardware Detection & Self-Tuning Commands

You don't need to guess which backend or arguments to use. Run the built-in profiling tool:

```bash
# 1. Inspect your hardware tier and recommended configuration
npm run detect

# 2. Automatically launch the server tuned for your hardware
npm run start:auto
# or on Windows:
scripts\start-auto.bat
```

> [!TIP]
> **Desktop Fluidity Guarantee:** On CPU or hybrid runs, the dynamic detector intentionally leaves 1 to 2 CPU logical cores unassigned. This ensures your operating system, mouse cursor, and browser test automation never freeze or stutter during vision inference.

---

## 5. Quickstart Guide

### 1. Clone the Repository
```bash
git clone https://github.com/Alves404/Web-Vision.git
cd Web-Vision
```

### 2. Automated 1-Click Engine & Model Setup
Install both the matching `llama.cpp` binary and Moondream 2 weights in one step:

* **Windows (PowerShell / NPM):**
  ```bash
  npm run setup:all
  ```
  *(Or run individually: `npm run setup:engine` followed by `npm run download:models`)*

* **Linux / macOS:**
  ```bash
  chmod +x scripts/*.sh
  ./scripts/setup-engine.sh
  ./scripts/download-models.sh
  ```

### 3. Start Local Vision Server with Hardware Auto-Tuning
Start the server using the adaptive launcher:

```bash
npm run start:auto
```
*(Or double-click `scripts\start-auto.bat` on Windows)*

The local OpenAI-compatible API will automatically listen on `http://127.0.0.1:5001/v1/chat/completions`.

*(Manual startup scripts are also available if you prefer explicit control: `scripts\start-vulkan.bat`, `scripts\start-cuda.bat`, or `scripts\start-cpu.bat`)*

### 4. Run an Inspection Test
```bash
node src/vision-bridge.js "sample_screen.png" "Find the login button and state coordinates"
```

---

## 6. Teaching Antigravity & AI Agents

When pairing with **Google Antigravity** or another AI coding assistant, direct the agent to read [`docs/ANTIGRAVITY_INTEGRATION.md`](docs/ANTIGRAVITY_INTEGRATION.md).

The agent will autonomously:
1. Iniciar ou conectar ao navegador via Chrome DevTools MCP.
2. Capturar screenshots via Chrome DevTools MCP (`take_screenshot`).
3. Executar extração compacta de DOM via `evaluate_script`.
4. Consultar `src/vision-bridge.js` para obter coordenadas e ações precisas com **zero tokens de imagem em nuvem**.
5. Disparar ações (`click`, `fill`, `press_key`) com precisão submétrica.

### Instalação e Configuração Rápida do Chrome DevTools MCP

Para habilitar o controle do navegador no **Antigravity IDE** (ou qualquer cliente compatível com MCP):
1. Certifique-se de ter o **Google Chrome** e o **Node.js 18+** instalados.
2. Configure o servidor no seu arquivo de ferramentas MCP (`mcp_config.json`):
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
*(Ou instale através do marketplace/painel de plugins do Antigravity IDE buscando por `Chrome DevTools`)*.

### Chrome DevTools MCP no Antigravity IDE (Sessão Limpa Sem Login vs. Com Login)

Ao utilizar o **Antigravity IDE** com o plugin Chrome DevTools MCP, você dispõe de dois modos de controle web:

1. **Sessão Limpa / Sem Login (Modo Padrão de QA):**
   - Ao chamar `new_page("https://site.com")`, o Antigravity IDE abre automaticamente uma janela dedicada e isolada do Chromium com perfil limpo (`--no-first-run`, `--no-default-browser-check`).
   - Não compartilha logins pessoais, histórico ou cookies, sendo ideal para testes de cadastro, questionários e provas online do zero.
2. **Sessão com Login / Depuração Ativa (Para páginas com 2FA / SSO):**
   - Se o teste exigir uma conta corporativa já logada, inicie o Chrome com `--remote-debugging-port=9222 --user-data-dir="C:\chrome-dev-profile"` e faça login manualmente.
   - O Antigravity IDE se conectará à sessão existente, inspecionando e controlando a aba autenticada sem precisar reinserir credenciais.
3. **Execução Visual ao Vivo na 2ª Aba (Você Assistindo no Monitor):**
   - Ao executar `new_page`, o Antigravity abre a atividade na **Segunda Aba** e foca com `select_page`.
   - Com as funções visuais do `src/qa-task-runner.js` (`highlightAndSelect`), o agente rola a página suavemente até cada pergunta, exibe um contorno fluorescente brilhante na resposta escolhida e mostra um badge HUD em tempo real com ritmo humanizado (350–500ms), permitindo que você assista ao questionário sendo respondido ao vivo na tela.

> [!IMPORTANT]
> **Regra Anti-Gabarito de Chat:** O Antigravity é instruído a atuar como **Piloto de QA ativo**. Ele é proibido de cuspir as respostas prontas como texto no chat; sua obrigação é clicar fisicamente em cada alternativa no navegador via DevTools para preencher o teste. Consulte o prompt template oficial em [`docs/ANTIGRAVITY_INTEGRATION.md`](docs/ANTIGRAVITY_INTEGRATION.md#7-prompt-template-recomendado-para-quizzes-e-formulários).

*Consulte o guia completo com tabela de comandos em [`docs/ANTIGRAVITY_INTEGRATION.md`](docs/ANTIGRAVITY_INTEGRATION.md).*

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

The token-reduction architecture, DOM-fusion synchronization bridge, multi-tier adaptive hardware matrix, and automated installation suite in this repository were engineered through pair programming between the repository author and **Google Antigravity**.

---

## 9. Credits & Authorship

* **Author & Maintainer:** Joao Vitor Alves — **Google Student Ambassador 2026** — [github.com/Alves404](https://github.com/Alves404) (`@Alves404`)
* **Project Repository:** [github.com/Alves404/Web-Vision](https://github.com/Alves404/Web-Vision)
* **Underlying Vision Model:** [Moondream 2](https://github.com/vikhyat/moondream) by Vikhyat Korrapati (Apache 2.0)
* **Local Inference Engine:** [llama.cpp](https://github.com/ggml-org/llama.cpp) by Georgi Gerganov (MIT)
* **License:** Apache License 2.0. See [LICENSE](LICENSE) for details.
