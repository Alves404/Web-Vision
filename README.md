# Web-Vision: Hybrid Local Visual AI Co-Processor & Browser QA Engine

[![Release: v2.0.0](https://img.shields.io/badge/Release-v2.0.0_Hybrid_Edition-blueviolet.svg)](https://github.com/Alves404/Web-Vision/releases/latest)
[![License: AGPL-3.0 + Apache-2.0](https://img.shields.io/badge/License-AGPL--3.0_%2B_Apache--2.0_Option-blue.svg)](LICENSING.md)
[![OS: Linux | Windows | macOS](https://img.shields.io/badge/OS-Linux_%7C_Windows_%7C_macOS-success.svg)](docs/HARDWARE_SETUP.md)
[![Hardware Footprint: ~1.7 GB Disk](https://img.shields.io/badge/Weights_Footprint-~1.7_GB_Disk_(%3C_2.5_GB_Active)-10b981.svg)](docs/BENCHMARKS.md)
[![Token Efficiency: Up to 99.3%](https://img.shields.io/badge/Cloud_Token_Savings-Up_to_99.3%25-brightgreen.svg)](docs/BENCHMARKS.md)
[![Zero Dependencies: Node.js 18+](https://img.shields.io/badge/Dependencies-0_npm_Packages_(Node_18%2B)-informational.svg)](package.json)

> **Give your primary AI Coding IDE local visual eyes—without burning cloud vision tokens or freezing low-spec hardware.**
>
> **Web-Vision** is a hardware-safe, cross-platform (**Linux, Windows, macOS**) local visual AI bridge and DOM-fusion automation engine. It runs a curated, ultra-lightweight **Moondream 2 (`Q4_K_M`)** vision stack locally on your GPU or CPU (`~1.7 GB` disk weights, `~2.1–2.5 GB` active RAM/VRAM) and connects directly to **Google Antigravity IDE (`agy`), OpenAI Codex, Cursor, Claude Code, Windsurf, or VS Code**—delivering **up to 99.27% cloud token efficiency** in Hybrid Mode or **100% zero cloud tokens** in Standalone Local Mode.

<p align="center">
  <img src="docs/assets/benchmark-summary.svg" alt="Web-Vision v2.0 Verified Token Efficiency and Low-Hardware Benchmark" width="100%">
</p>

---

## Why Web-Vision?

Modern AI browser agents typically upload full-resolution screenshots (`1,100–2,500+` vision tokens each) alongside bloated raw HTML/accessibility trees (`4,000–6,000+` tokens) on every click. A single 50-step QA test run can burn **266,000+ cloud tokens**, quickly exhausting daily quotas and exposing private staging screens to external servers.

Web-Vision solves both **token cost** and **hardware accessibility** simultaneously:

| Core Pillar | What Web-Vision Delivers |
| :--- | :--- |
| **Ultra-Low Hardware Footprint (`~1.7 GB` weights)** | Runs smoothly on budget laptops, integrated GPUs (Intel UHD / Iris Xe / AMD Vega), entry 2–4 GB GPUs (RX 550, GTX 1050/1650), Apple Silicon, and **2-core CPU-only Linux machines** (leaving `5.57 GB` free on a `7.8 GB` RAM host during live inference). Automatically reserves CPU threads and RAM so your desktop, browser, and IDE **never freeze**. |
| **Up to 99.27% Cloud Token Efficiency** | **0 cloud vision tokens** are ever uploaded. In **Hybrid Extension Mode**, screenshots and raw DOM (`16,005 B` -> `472 B`, `-97.1%`) are fused locally, returning only a `~39` token average JSON coordinate action to your primary AI (`99.27%` saved vs. full Cloud VLM+DOM). In **Standalone Local Mode**, cloud token usage is **0 (`100%` local)**. |
| **`agy`-Inspired Interactive CLI Panel** | Zero-dependency terminal dashboard (`npm start`) featuring an **ASCII boot animation**, live hardware & server telemetry, guided setup wizard, and `/slash` commands (`/setup`, `/model`, `/mode`, `/hardware`, `/start`, `/doctor`, `/benchmark`, `/ide`). |
| **Pinned Curated Stack + Hardware-Gated BYOM** | Ships locked by default to a battle-tested **Moondream 2 Q4_K** stack for reliable QA precision. Already have a preferred local GGUF model? Paste its **download link / Hugging Face repo** or **local folder**—our **Hardware Safety Traffic Light** checks your GPU, CPU, and RAM before allowing unsafe weights. |
| **100% Live Foreground Execution** | Pre-configured with `--headless=false`, `--chrome-arg=--start-maximized`, `bringToFront: true`, and luminous `#10b981` green selection highlights so you watch every step live on your monitor. |

---

## Quick Start (Copy & Paste)

### Prerequisites
* **Node.js 18+** (`node -v`) and **Git** (`git --version`)
* **Google Chrome** or **Chromium** (for live foreground browser automation)

### Option A — 1-Line Terminal Copy-Paste

* **Linux & macOS (Bash / Zsh):**
  ```bash
  curl -fsSL https://raw.githubusercontent.com/Alves404/Web-Vision/master/scripts/install.sh | bash
  ```

* **Windows (PowerShell):**
  ```powershell
  irm https://raw.githubusercontent.com/Alves404/Web-Vision/master/scripts/install.ps1 | iex
  ```

* **Manual Git Clone (All Platforms — Zero `npm install` Required):**
  ```bash
  git clone https://github.com/Alves404/Web-Vision.git
  cd Web-Vision
  npm start
  ```

### Option B — Copy-Paste Prompt for Your AI Coding IDE
**OpenAI Codex** users can run `npm run setup:codex` or select Hybrid option 6 in `/setup`. See the [Codex setup and regional capture guide](docs/CODEX.md).

Paste the block below directly into **Google Antigravity IDE (`agy`), OpenAI Codex, Cursor, Claude Code, Windsurf, or VS Code Copilot** to let your AI assistant install and wire Web-Vision in Hybrid Mode automatically:

```text
Clone https://github.com/Alves404/Web-Vision.git (or open the local Web-Vision directory),
inspect my GPU/CPU/RAM hardware profile with `node src/hardware-detector.js`,
configure Chrome DevTools MCP in visible foreground mode via `npm run setup:codex` for Codex or `npm run setup:mcp` for other clients,
install the matching hardware-accelerated llama.cpp binary via `npm run setup:engine`,
download the pinned official Moondream 2 Q4_K vision stack via `npm run download:models`,
verify the setup with `npm run doctor`, and start the local vision server on port 5001.
```

---

## Interactive CLI Control Panel (`npm start`)

Launch the `agy`-inspired terminal control panel anytime with `npm start` (or `node bin/web-vision.js`):

```text
   __        __   _        __     ___     _
   \ \      / /__| |__     \ \   / (_)___(_) ___  _ __
    \ \ /\ / / _ \ '_ \ ____\ \ / /| / __| |/ _ \| '_ \
     \ V  V /  __/ |_) |_____\ V / | \__ \ | (_) | | | |
      \_/\_/ \___|_.__/       \_/  |_|___/_|\___/|_| |_|
  Web-Vision CLI v2.0.0 | AGPL-3.0 + Apache-2.0 | Zero-Dependency Hybrid Vision Panel
  ────────────────────────────────────────────────────────────────────────────
  Mode:       HYBRID EXTENSION (Paired IDE: antigravity | Up to 99% token savings)
  Model:      Moondream 2 (Q4_K_M Official Pinned) [READY]
  Hardware:   Tier 2 / Tier 4 Adaptive | Safety: ● GREEN (Optimal Fit)
  Server:     ● ONLINE (http://127.0.0.1:5001)
  ────────────────────────────────────────────────────────────────────────────
  web-vision (hybrid) ❯
```

An ASCII eye blinks and opens into the Web-Vision logo when you run `npm start` or `npm run setup` in an interactive terminal. Press any key to skip it or run `npm run setup -- --no-anim` to go straight to the wizard.

### Guided Setup Wizard (`/setup`) & Model Policy

When you run `/setup` (or `/model`), Web-Vision walks you through:

1. **Operation Mode:**
   * **Hybrid Extension Mode (Default / Recommended):** Connects Web-Vision as a zero-cloud-vision-token visual extension to your primary AI IDE via MCP (`~96.5% – 99.4%` cloud token reduction).
   * **Standalone Local Mode:** 100% local execution (`0` external cloud tokens).
2. **Local AI Selection (Curated Default vs. Bring-Your-Own-Model):**
   * **"Do you already have a preferred local AI model (GGUF)? -> No (Recommended)"**  
     Automatically installs the exact validated stack:
     * **Text Model:** `models/moondream2-q4_k.gguf` (~877 MB — `corono1/moondream2-2b-q4_k_m-gguf`)
     * **Vision Projector:** `models/moondream2-mmproj-f16.gguf` (~868 MB — `moondream/moondream2-gguf`)
     * **Chat Template:** `templates/moondream.jinja`
   * **"Yes — I have my own local AI"**  
     Choose **Paste Download Link** (supports direct `.gguf` links or Hugging Face repository URLs with automatic quantization listing) or **Paste Local Directory** (automatically scans `.gguf`, `mmproj`, and `.jinja` files).
3. **Hardware Safety Traffic Light (`GREEN` / `YELLOW` / `RED`):**
   * **GREEN:** Optimal fit for your GPU VRAM, CPU cores, and RAM.
   * **YELLOW:** Automatically throttles GPU offload layers, context window, and worker threads to guarantee smooth OS multitasking.
   * **RED (Blocked by Default):** Prevents downloading or launching models that would exhaust RAM/VRAM and freeze your PC, recommending the pinned Moondream 2 Q4_K stack instead. *(Experienced users can explicitly override with `--force` or by typing `FORCE`.)*

### Panel Slash Commands

| Command | Description |
| :--- | :--- |
| `/setup` | Run guided wizard (Mode, Pinned Moondream 2 or Custom AI, Engine & MCP) |
| `/status` | Refresh live hardware, active model, safety badge, and port 5001 status |
| `/model` | Switch between Pinned Moondream 2 Q4_K and Custom Download Link / Local Folder |
| `/mode` | Toggle between `hybrid` (IDE extension) and `standalone` (100% local) |
| `/hardware` | Run deep GPU VRAM, CPU thread budget, and RAM headroom inspection |
| `/start` / `/stop` | Start or stop the managed background `llama-server` on `127.0.0.1:5001` |
| `/doctor` | Run pre-flight diagnostics (Node 18+, Chrome, Engine, Weights, MCP, Skill) |
| `/benchmark` | Run empirical hardware & 99% token-efficiency benchmark on your machine |
| `/mcp` | Sync foreground Chrome DevTools MCP (`mcp_config.json`) & global agent skill |
| `/ide` | Print ready-to-copy-paste prompts for Antigravity IDE, Codex, Cursor & Claude Code |
| `/help` / `/exit` | Show command reference or cleanly stop managed processes and exit |

---

## Live Hybrid Automation Workflow

1. Ensure your local vision server is online (`npm start` -> `/start`, or `npm run start:auto`).
2. Paste this execution prompt into **Antigravity IDE** (or any MCP-capable AI coding assistant):

```text
Act as an Autonomous Visual QA Pilot executing the Web-Vision Hybrid Protocol.
Complete the web workflow at: [INSERT_TARGET_URL_HERE]

MANDATORY FOREGROUND & ZERO-CLOUD-VISION-TOKEN DIRECTIVES:
1. NEVER execute in headless mode or hidden background tabs.
2. Open the page with `new_page({ url: "...", background: false })` and IMMEDIATELY call
   `select_page({ pageId, bringToFront: true })` and `resize_page({ pageId, width: 1280, height: 720 })`.
3. Do NOT dump answer keys in chat.
4. Inject `src/qa-task-runner.js` and `src/dom-extractor.js` into the active tab and, for each step:
   - Capture `./current_capture.png` locally and save window.extractDOMSnapshot(30) to `./current_dom.json`.
   - Query local vision via `node src/vision-bridge.js "./current_capture.png" "<goal>" --dom "./current_dom.json" --compact`. Stop on abstention.
   - Click choices live on screen using `window.highlightAndSelect` (#10b981 glowing green outline).
   - Advance with `window.advanceWithVisualFeedback({verify: true})`. Inspect failed transitions before proceeding.
5. Output only concise 1-line progress updates per step.
```

---

## Verified Benchmarks & Token Efficiency Proof

Full reproducible formulas, payload byte counts, and low-hardware telemetry are documented in [**`docs/BENCHMARKS.md`**](docs/BENCHMARKS.md) (re-run anytime with `npm run benchmark`):

| Architecture / Operating Condition | Cloud Vision Tokens / Step | Total Cloud Tokens (50-Step Run) | Verified Cloud Token Savings |
| :--- | :---: | :---: | :---: |
| **Traditional Cloud VLM + Raw Page DOM** | 1,167 | 266,200 | Baseline (0%) |
| **Cloud VLM (`1280×720` Screenshot-Only)** | 1,167 | 66,100 | — |
| **Web-Vision Hybrid Extension Mode (Ideal Flow)** | **0** | **1,950** | **99.27% vs Full / 97.05% vs Image-Only** |
| **Web-Vision Standalone Local Mode** | **0** | **0** | **100.00% (Zero Cloud Cost)** |

---

## Architecture & Deep-Dive Documentation

```text
[ Live Chrome Tab ] ──> [ Local Screenshot + Dense DOM (-98.5% noise) ]
                              │
                              ▼
               [ Local Moondream 2 Q4_K (:5001) ]  (0 Cloud Tokens | < 2.2 GB RAM/VRAM)
                              │
                              ▼
               [ Compact Action JSON (~39-46 tok) ] ──> [ Primary AI IDE (Hybrid Mode) ]
```

* [**Benchmarks & 99% Efficiency Proof**](docs/BENCHMARKS.md) — Empirical token math, DOM compression ratios, and low-spec hardware telemetry.
* [**AI IDE & Antigravity Integration Protocol**](docs/ANTIGRAVITY_INTEGRATION.md) — Foreground tab orchestration, MCP setup, and Hybrid IDE pairing.
* [**Hardware Setup & Safety Guardrails**](docs/HARDWARE_SETUP.md) — Linux `sysfs`/Vulkan/CUDA setup, 4-tier matrix, and Traffic Light thresholds.
* [**QA Automation Playbook**](docs/QA_AUTOMATION_PLAYBOOK.md) — Multi-step forms, glowing live selection, and modal handling patterns.
* [**Release Changelog**](CHANGELOG.md) — Detailed history of v2.0.0 and earlier releases.

---

## Licensing (`AGPL-3.0` + `Apache-2.0` Option)

Web-Vision uses a dual open-source copyleft + permissive/commercial licensing strategy (see [**`LICENSING.md`**](LICENSING.md) for full details):

* **Open-Source Primary License ([`LICENSE`](LICENSE) — GNU AGPL-3.0):** Free for developers, students, QA engineers, academic research, and internal automation, while preventing third parties from wrapping Web-Vision into a closed-source commercial SaaS without contributing improvements back to the community.
* **Permissive Assets & Commercial Alternative ([`LICENSE-APACHE`](LICENSE-APACHE) — Apache-2.0):** Chat templates (`templates/*.jinja`), sample config schemas (`config/*.sample.json`), and MCP snippets are permissively available under **Apache-2.0**. Organizations requiring an Apache-2.0 / commercial exception for proprietary closed-source products may contact the author.

---

## Credits & Authorship

* **Author & Maintainer:** Joao Vitor Alves — **Google Student Ambassador 2026** — [github.com/Alves404](https://github.com/Alves404) (`@Alves404`)
* **Underlying Default Vision Model:** [Moondream 2](https://github.com/vikhyat/moondream) by Vikhyat Korrapati (Apache-2.0)
* **Local Inference Runtime:** [llama.cpp](https://github.com/ggml-org/llama.cpp) by Georgi Gerganov & Contributors (MIT)
