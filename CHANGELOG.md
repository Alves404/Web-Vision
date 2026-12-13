# Changelog

All notable changes to the **Moondream Vision QA & Web Automation Suite** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.0.0] - 2026-12-13

### Added
- **`agy`-Inspired Interactive CLI Control Panel (`bin/web-vision.js`, `src/cli-panel.js`)**:
  - Zero-dependency Node.js terminal dashboard (`npm start`) featuring a skippable **ASCII scanline boot animation**, live hardware/model/server telemetry card, guided `/setup` onboarding wizard, and `/slash` commands (`/setup`, `/status`, `/model`, `/mode`, `/hardware`, `/start`, `/stop`, `/doctor`, `/benchmark`, `/mcp`, `/ide`, `/clear`, `/help`, `/exit`).
- **Hybrid Extension Mode & Standalone Local Mode (`src/config-store.js`)**:
  - Persistent `config/web-vision.json` store pairing local vision inference with primary AI Coding IDEs (Google Antigravity IDE / `agy`, Cursor, Claude Code, Windsurf, VS Code Copilot) for **up to 99.4% cloud token reduction**, alongside a **100% zero-cloud-token** Standalone Local Mode.
- **Pinned Moondream 2 Q4_K Stack + Hardware-Safe Custom BYOM (`src/model-manager.js`)**:
  - Locked default model catalog strictly to validated `models/moondream2-q4_k.gguf` (~877 MB), `models/moondream2-mmproj-f16.gguf` (~868 MB), and `templates/moondream.jinja`.
  - Added smart Bring-Your-Own-Model resolution supporting direct `.gguf` links (with automatic Hugging Face `/blob/` to `/resolve/` normalization), Hugging Face repository URLs via REST API, and local directory/file scanning.
  - Added **Hardware Safety Traffic Light (`GREEN` / `YELLOW` / `RED`)** verifying GPU VRAM, CPU worker headroom, and system RAM before downloading or launching weights—blocking unsafe models by default while permitting explicit `FORCE` / `--force` override for advanced users.
- **Full Linux, macOS & Windows Cross-Platform Installers**:
  - Replaced Windows-only PowerShell npm scripts with cross-platform Node.js installers (`scripts/setup-engine.js`, `scripts/download-models.js`) dynamically matching upstream `ggml-org/llama.cpp` releases across Linux (`x64`/`arm64`), macOS (`arm64`/`x64`), and Windows (`x64`/`arm64`).
  - Added 1-line terminal copy-paste bootstrappers (`scripts/install.sh` and `scripts/install.ps1`) and AI IDE copy-paste installation prompts (`/ide`).
- **Reproducible Benchmark & 99% Token-Efficiency Proof Suite (`scripts/benchmark.js`, `docs/BENCHMARKS.md`, `docs/assets/benchmark-summary.svg`)**:
  - Empirical token consumption proof, DOM compression benchmarks (`-98.5%`), live local inference latency & `llama-server` RSS memory telemetry, and publication-grade SVG chart generation.
- **Automated Zero-Dependency Test Suite (`scripts/test-suite.js`)**:
  - Unit and integration tests covering configuration persistence, 4-tier hardware profiling, Traffic Light safety blocking and `--force` overrides, Hugging Face URL parsing, local directory scanning, vision bridge matching, and CLI commands.

### Changed
- **Dual Open-Source Licensing (`LICENSE`, `LICENSE-APACHE`, `LICENSING.md`)**:
  - Transitioned primary open-source project license to **GNU AGPL-3.0** (`AGPL-3.0-only`) to protect against closed-source SaaS appropriation, while providing **Apache-2.0** for permissive templates/schemas and alternative commercial licensing.
- **Enhanced Cross-Platform GPU & VRAM Detection (`src/hardware-detector.js`)**:
  - Added Linux kernel DRM sysfs VRAM inspection (`/sys/class/drm/card*/device/mem_info_vram_total`), virtual hypervisor display filtering, Windows 64-bit registry `qwMemorySize` (>4 GB VRAM fix), and Apple Silicon unified memory scaling.
- **100% International English Public Repository**:
  - Standardized `README.md`, `docs/*.md`, `AGENTS.md`, `.agents/skills/web-vision/SKILL.md`, CLI outputs, and error messages in English.

---

## [1.1.2] - 2026-11-01

### Performance & Latency Optimizations
- **Semantic DOM Interpretation & Smart Label Resolution (`src/dom-extractor.js`)**:
  - Implemented `resolveElementText` which traverses `label[for]`, wrapping `<label>`, and adjacent sibling spans to resolve true answer choices for radio buttons and checkboxes (which previously had empty inner text).
  - Added boilerplate filtering (`isNoiseElement`) to automatically discard global navigational headers, footers, social links, and cookie consent overlays.
  - Added question context scanner (`detectActiveQuestion`) to capture the active question title.
  - Added ultra-dense prompt serializer (`formatDenseDOM`) reducing prompt token footprint by over **65%**.
- **Accelerated Vision Inference Pipeline (`src/vision-bridge.js`)**:
  - Integrated HTTP Keep-Alive connection pooling (`httpKeepAliveAgent`) eliminating TCP socket handshake overhead on sequential queries.
  - Reduced token generation budget from 220 to **75 max_tokens** with greedy decoding (`temperature: 0.0`) and early stop tokens (`\n\n`, `Question:`, `User:`, `Assistant:`), dropping latency to sub-second (~800ms) on warm inference.
  - Implemented multi-layer intelligent matcher (`matchDomCandidate`): element ID exact match, explicit option letter extraction (`"Option B"`, `"Alternativa B"`), stripped text containment, and spatial coordinate proximity.
  - Added fast-path heuristic (`tryFastPath`) for instant navigation button clicks (<5ms).

---

## [1.1.1] - 2026-11-01

### Fixed
- **Guaranteed Foreground Browser Visibility (Anti-Background Fix)**:
  - Updated `mcp_config.json`, `.mcp.json`, and `scripts/setup-mcp.js` to include `--headless=false` and `--chrome-arg=--start-maximized` so Chrome DevTools MCP never launches minimized or hidden in the background.
  - Updated `.agents/skills/web-vision/SKILL.md`, `AGENTS.md`, `README.md`, `docs/ANTIGRAVITY_INTEGRATION.md`, and `docs/QA_AUTOMATION_PLAYBOOK.md` to enforce explicit MCP tool parameters: `new_page({ url, background: false })` followed immediately by `select_page({ pageId, bringToFront: true })`.
  - Removed ambiguous prompt phrasing (`"without login"`) that caused AI assistants to misinterpret tasks as headless/isolated background runs.
- **Browser `window` Scope Binding & HUD Overlay Removal (`src/qa-task-runner.js` & `src/dom-extractor.js`)**:
  - Removed the floating status HUD overlay (`#web-vision-live-hud` / `"Respondendo: ..."`) from the browser DOM so it no longer triggers extra DOM mutations, `backdrop-filter` composite lag, or visual text pollution inside Moondream 2 screenshots.
  - Attached `extractCompactDOM`, `highlightAndSelect`, `advanceWithVisualFeedback`, `inspectFormState`, and `waitForStableDOM` directly to `window` when injected into a page via `evaluate_script`.
- **Global Antigravity Skill & Plugin Synchronization (`scripts/setup-mcp.js` & `scripts/doctor.js`)**:
  - `npm run setup:mcp` (and `npm run setup:all`) now automatically syncs `.agents/skills/web-vision/SKILL.md` to `~/.agents/skills/web-vision/SKILL.md` and updates `~/.gemini/config/plugins/chrome-devtools-plugin/mcp_config.json` (when present) so the protocol works from any workspace directory.
  - `npm run doctor` now verifies foreground MCP flags and global skill installation.
- **PowerShell Download Acceleration (`scripts/download-models.ps1` & `scripts/setup-engine.ps1`)**:
  - Added `$ProgressPreference = "SilentlyContinue"` to eliminate PowerShell's console progress bar bottleneck during `Invoke-WebRequest`, accelerating 1.8 GB GGUF model downloads by over 10x on Windows.

---

## [1.1.0] - 2026-11-01

### Added
- **Dynamic Hardware Adaptation Engine (`src/hardware-detector.js`)**:
  - Automatically queries host CPU architecture, logical core counts, system RAM, GPU vendor, and dedicated video memory (VRAM) across Windows, Linux, and macOS.
  - Built with zero external npm dependencies, using native OS commands (PowerShell/CIM on Windows, `nvidia-smi`, `lspci`, and `system_profiler` on macOS).
  - Automatically evaluates host capabilities into **4 Performance Tiers** (Entry/Integrated, Mainstream/Mid-Range, Pro/Workstation, CPU Fallback).
  - Caches configuration in `config/hardware-profile.json` for reproducible runs.
  - Supports `--json`, `--save`, `--dry-run`, and direct `--launch` modes.
- **1-Click Automated Engine Installer (`scripts/setup-engine.ps1` & `scripts/setup-engine.sh`)**:
  - Automatically selects and downloads the matching `llama.cpp` pre-built release package from `ggml-org/llama.cpp` (CUDA 12.4 for NVIDIA, Vulkan for AMD/Intel, CPU/AVX2 for non-GPU systems).
  - Extracts `llama-server.exe` and companion runtime DLLs directly into `engine/`.
  - Added `npm run setup:engine` and `npm run setup:all` (engine + model weights) scripts to `package.json`.
- **Smart 1-Click Launchers (`scripts/start-auto.bat` & `scripts/start-auto.sh`)**:
  - Launches `llama-server` dynamically tuned to the user's hardware with no manual flag editing required.
  - Automatically prompts and executes engine setup or model download if prerequisites are missing.
- **Autonomous Chrome DevTools MCP & Skill Auto-Discovery**:
  - Bundled `mcp_config.json`, `.mcp.json`, and `.agents/skills/web-vision/SKILL.md` in the repository root for zero-touch MCP discovery in Antigravity IDE.
  - Added `scripts/setup-mcp.js` and integrated it into `npm run setup:mcp` and `npm run setup:all`.
  - Added `AGENTS.md` enforcing autonomous execution rules, unauthenticated Tab 2 session focus, and strict anti-chat-answer directives.
- **Live Human-Visible Tab 2 Automation (`src/qa-task-runner.js`)**:
  - Implemented `highlightAndSelect` with glowing fluorescent green visual feedback, smooth scroll, and natural human pacing (350–500ms).
  - Implemented `advanceWithVisualFeedback` for modal interception, step progression, and on-screen HUD badge (`#web-vision-live-hud`).
  - Implemented `waitForStableDOM` for dynamic LMS and quiz layout synchronization.
- **Pre-Flight Diagnostics Suite (`scripts/doctor.js`)**:
  - Added `npm run doctor` to verify Node.js (v18+), Google Chrome, llama.cpp engine, Moondream 2 model weights, local server status, and MCP configuration with clean, standardized terminal output.
- **Multi-Tier Hardware Compatibility Matrix**:
  - Expanded the hardware documentation and README matrix from a static 4-line author-specific table into a comprehensive 4-tier matrix accommodating budget iGPUs (Intel UHD/Iris Xe), 2GB VRAM cards, workstations (RTX 4090 / Apple Silicon), and CI/Docker environments.

### Changed
- **OS Fluidity & Thread Starvation Protection**:
  - Dynamically calculates CPU worker thread budgets (`logicalCores - 2` or capped at 60-70% on low-end systems), guaranteeing 1 to 2 CPU cores remain free for the OS, mouse cursor, and browser automation.
  - Updated `scripts/start-cpu.bat`, `scripts/start-vulkan.bat`, and `scripts/start-cuda.bat` to support environment variable overrides (`MOONDREAM_LAYERS`, `MOONDREAM_THREADS`, `MOONDREAM_CTX`).
- **Low-VRAM Out-of-Memory Protection**:
  - When running on Tier 1 (integrated graphics or $\le$ 2GB VRAM), layer offload is safely capped at 10–18 layers (instead of hardcoded 99 layers), preventing Vulkan device memory allocation crashes.
- **High-End Workstation Scaling**:
  - On Tier 3 workstations ($\ge$ 8GB VRAM), context size scales up to 4096 tokens with turbo batch sizes for complex visual QA pipelines.
- **Documentation**:
  - Overhauled `README.md`, `docs/HARDWARE_SETUP.md`, and `docs/ANTIGRAVITY_INTEGRATION.md` to reflect the dynamic hardware engine and new 1-click commands.
- **Package Metadata**:
  - Bumped version to `1.1.0` in `package.json`.
  - Added npm scripts: `detect`, `start:auto`, `setup:engine`, `setup:all`.

---

## [1.0.0] - 2026-11-01

### Added
- Initial release of the Moondream Vision QA & Web Automation Suite.
- Token-saver vision bridge (`src/vision-bridge.js`) fusing browser screenshots with compact DOM summaries.
- Zero-token visual inference via local Moondream 2 (1.8B) model.
- Compact DOM extractor (`src/dom-extractor.js`) and generalized QA task runner (`src/qa-task-runner.js`).
- Antigravity integration protocol (`docs/ANTIGRAVITY_INTEGRATION.md`).
- Enterprise QA playbook (`docs/QA_AUTOMATION_PLAYBOOK.md`).
- Initial startup batch scripts for AMD Vulkan, NVIDIA CUDA, and CPU.
