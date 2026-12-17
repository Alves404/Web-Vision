/**
 * Web-Vision Interactive Terminal Panel (Inspired by Google Antigravity `agy` CLI)
 *
 * Pure Node.js (zero external npm dependencies) TUI featuring:
 * - Animated ASCII boot sequence (skippable on keypress, disabled on --no-anim / non-TTY)
 * - Live Status Card (Operation Mode, Pinned/Custom Model, Hardware Safety Traffic Light, Server Port)
 * - Guided Setup Wizard:
 *     1. Hybrid Extension Mode (up to 99% token savings) vs Standalone Local Mode (0 cloud tokens)
 *     2. Pinned Moondream 2 Q4_K stack (~877 MB + ~868 MB + moondream.jinja) vs Custom URL / Local Dir
 *     3. Hardware Compatibility Guardrail (GREEN / YELLOW / RED with explicit FORCE override)
 * - Persistent Slash-Command REPL (/setup, /model, /mode, /hardware, /start, /stop, /doctor,
 *   /benchmark, /mcp, /ide, /clear, /help, /exit)
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const readline = require('readline');
const { spawn } = require('child_process');

const pkg = require('../package.json');
const {
  PROJECT_ROOT,
  OFFICIAL_MODEL,
  hasSavedConfig,
  loadConfig,
  saveConfig,
  resolveModelPaths,
  toPortablePath
} = require('./config-store');
const {
  evaluateHardwareProfile,
  buildLlamaArgs,
  resolveLlamaBinary,
  saveProfile
} = require('./hardware-detector');
const {
  formatBytes,
  parseModelLinkInput,
  probeRemoteFileSize,
  inspectHuggingFaceRepo,
  scanLocalModelDirectory,
  assessModelCompatibility,
  downloadFileWithProgress,
  installOfficialMoondream
} = require('./model-manager');

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  brightCyan: '\x1b[96m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  brightMagenta: '\x1b[95m',
  green: '\x1b[32m',
  brightGreen: '\x1b[92m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  gray: '\x1b[90m',
  white: '\x1b[97m',
  hideCursor: '\x1b[?25l',
  showCursor: '\x1b[?25h',
  clearScreen: '\x1b[2J\x1b[H'
};

const ASCII_LOGO_LINES = [
  ' __        __   _        __     ___     _             ',
  ' \\ \\      / /__| |__     \\ \\   / (_)___(_) ___  _ __  ',
  '  \\ \\ /\\ / / _ \\ \'_ \\ ____\\ \\ / /| / __| |/ _ \\| \'_ \\ ',
  '   \\ V  V /  __/ |_) |_____\\ V / | \\__ \\ | (_) | | | |',
  '    \\_/\\_/ \\___|_.__/       \\_/  |_|___/_|\\___/|_| |_|'
];

const SLASH_COMMANDS = [
  { cmd: '/setup', desc: 'Run guided wizard (Mode, Pinned Moondream 2 or Custom AI, Engine & MCP)' },
  { cmd: '/status', desc: 'Refresh live hardware, model, and server status dashboard' },
  { cmd: '/model', desc: 'Switch between Official Moondream 2 Q4_K and Custom URL/Directory' },
  { cmd: '/mode', desc: 'Switch between Hybrid Extension Mode and Standalone Local Mode' },
  { cmd: '/hardware', desc: 'Inspect GPU VRAM, CPU threads, RAM reserves & Traffic Light safety' },
  { cmd: '/start', desc: 'Launch hardware-tuned local vision server in background (:5001)' },
  { cmd: '/stop', desc: 'Stop managed background vision server' },
  { cmd: '/doctor', desc: 'Run pre-flight diagnostics (Node, Chrome, Engine, Weights, MCP)' },
  { cmd: '/benchmark', desc: 'Run hardware footprint & 99% token-efficiency benchmark proof' },
  { cmd: '/mcp', desc: 'Configure foreground Chrome DevTools MCP & global agent skill' },
  { cmd: '/ide', desc: 'Show copy-paste integration prompt for Antigravity, Codex, Cursor & Claude' },
  { cmd: '/clear', desc: 'Clear terminal and redraw panel header' },
  { cmd: '/help', desc: 'List all available slash commands' },
  { cmd: '/exit', desc: 'Gracefully stop managed server and close panel' }
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Checks if local llama-server is currently responding on host:port.
 */
function probeServerOnline(host = '127.0.0.1', port = 5001, timeoutMs = 1000) {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: host,
        port,
        path: '/health',
        timeout: timeoutMs
      },
      (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 500);
      }
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

/**
 * Plays a sleek, skippable ASCII scanline boot animation when running in an interactive TTY.
 */
async function playIntroAnimation(options = {}) {
  if (options.noAnim || !process.stdout.isTTY) {
    return;
  }

  let skipped = false;
  const onKeypress = () => {
    skipped = true;
  };

  const canRaw = Boolean(process.stdin.isTTY && typeof process.stdin.setRawMode === 'function');
  const prevRaw = canRaw ? process.stdin.isRaw : false;

  try {
    process.stdout.write(ANSI.hideCursor + ANSI.clearScreen);
    if (canRaw) {
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.once('data', onKeypress);
    }

    const palette = [ANSI.brightCyan, ANSI.cyan, ANSI.brightCyan, ANSI.brightMagenta, ANSI.magenta];

    // Phase 1: Scanline reveal of ASCII logo
    for (let step = 0; step <= ASCII_LOGO_LINES.length; step += 1) {
      if (skipped) break;
      process.stdout.write('\x1b[H');
      console.log('');
      for (let i = 0; i < ASCII_LOGO_LINES.length; i += 1) {
        if (i < step) {
          console.log(`  ${palette[i % palette.length]}${ANSI.bold}${ASCII_LOGO_LINES[i]}${ANSI.reset}`);
        } else if (i === step) {
          const glitch = ASCII_LOGO_LINES[i].replace(/[^\s]/g, '░');
          console.log(`  ${ANSI.gray}${glitch}${ANSI.reset}`);
        } else {
          console.log('');
        }
      }
      await sleep(75);
    }

    // Phase 2: Subsystem telemetry pulse
    const bootSteps = [
      'Scanning host GPU VRAM, CPU cores & RAM reserves...',
      'Activating Hardware Safety Traffic Light Guardrail...',
      'Initializing Hybrid AI Bridge & Zero-Token Vision Engine...'
    ];

    if (!skipped) {
      console.log(
        `\n  ${ANSI.dim}Hybrid Local Vision Co-Processor & DOM-Fusion Engine v${pkg.version}${ANSI.reset}`
      );
      for (const msg of bootSteps) {
        if (skipped) break;
        process.stdout.write(`  ${ANSI.brightCyan}[●]${ANSI.reset} ${msg}`);
        await sleep(140);
        process.stdout.write(`\r  ${ANSI.brightGreen}[✓]${ANSI.reset} ${msg}\n`);
      }
      await sleep(160);
    }
  } finally {
    if (canRaw) {
      process.stdin.removeListener('data', onKeypress);
      try {
        process.stdin.setRawMode(Boolean(prevRaw));
      } catch (e) {}
    }
    process.stdout.write(ANSI.showCursor);
  }
}

/**
 * Formats Traffic Light badge with ANSI colors.
 */
function formatTrafficLight(safety) {
  if (!safety) return `${ANSI.gray}UNKNOWN${ANSI.reset}`;
  if (safety.level === 'green') {
    return `${ANSI.brightGreen}${ANSI.bold}● GREEN${ANSI.reset} ${ANSI.green}(Optimal Fit — ~${safety.estimatedRuntimeGb} GB / ${safety.safeBudgetGb} GB safe budget)${ANSI.reset}`;
  }
  if (safety.level === 'yellow') {
    return `${ANSI.yellow}${ANSI.bold}● YELLOW${ANSI.reset} ${ANSI.yellow}(Auto-Throttled — ~${safety.estimatedRuntimeGb} GB / ${safety.safeBudgetGb} GB safe budget)${ANSI.reset}`;
  }
  return `${ANSI.red}${ANSI.bold}● RED${ANSI.reset} ${ANSI.red}(Unsafe for Hardware — ~${safety.estimatedRuntimeGb} GB > ${safety.safeBudgetGb} GB budget)${ANSI.reset}`;
}

/**
 * Prints the agy-style header banner and live system status dashboard.
 */
async function renderDashboardHeader(managedServerProc = null) {
  const cfg = loadConfig();
  const hw = evaluateHardwareProfile();
  const plan = buildLlamaArgs(hw, { config: cfg });
  const llamaBin = resolveLlamaBinary();
  const online = await probeServerOnline(cfg.server.host, cfg.server.port);

  const palette = [ANSI.brightCyan, ANSI.cyan, ANSI.brightCyan, ANSI.brightMagenta, ANSI.magenta];
  console.log('');
  for (let i = 0; i < ASCII_LOGO_LINES.length; i += 1) {
    console.log(`  ${palette[i % palette.length]}${ANSI.bold}${ASCII_LOGO_LINES[i]}${ANSI.reset}`);
  }
  console.log(
    `  ${ANSI.bold}Web-Vision CLI v${pkg.version}${ANSI.reset} ${ANSI.gray}| AGPL-3.0 + Apache-2.0 | Zero-Dependency Hybrid Vision Panel${ANSI.reset}`
  );
  console.log(
    `  ${ANSI.gray}────────────────────────────────────────────────────────────────────────────${ANSI.reset}`
  );

  const modeBadge =
    cfg.mode === 'hybrid'
      ? `${ANSI.brightCyan}${ANSI.bold}HYBRID EXTENSION${ANSI.reset} ${ANSI.gray}(Paired IDE: ${cfg.primaryIde} | Up to 99% token savings)${ANSI.reset}`
      : `${ANSI.brightMagenta}${ANSI.bold}STANDALONE LOCAL${ANSI.reset} ${ANSI.gray}(100% On-Device | 0 cloud tokens)${ANSI.reset}`;

  const weightsReady =
    plan.resolved.modelExists && (!plan.resolved.isOfficial || plan.resolved.mmprojExists);
  const modelStatus = weightsReady
    ? `${ANSI.brightGreen}[READY]${ANSI.reset}`
    : `${ANSI.yellow}[WEIGHTS NOT DOWNLOADED — run /setup]${ANSI.reset}`;

  const engineStatus = llamaBin
    ? `${ANSI.brightGreen}[INSTALLED]${ANSI.reset} ${ANSI.gray}(${hw.profile.backend.toUpperCase()})${ANSI.reset}`
    : `${ANSI.yellow}[NOT INSTALLED — run /setup]${ANSI.reset}`;

  const gpuDesc = hw.gpu.primary
    ? `${hw.gpu.primary.name} (${hw.gpu.primary.vramGb > 0 ? hw.gpu.primary.vramGb + ' GB VRAM' : 'Shared'})`
    : `CPU-Only (${hw.system.logicalCores} cores -> ${hw.system.safeThreads} safe threads)`;

  const serverBadge = online
    ? `${ANSI.brightGreen}${ANSI.bold}● ONLINE${ANSI.reset} ${ANSI.gray}(http://${cfg.server.host}:${cfg.server.port}${managedServerProc ? ', managed by panel' : ''})${ANSI.reset}`
    : `${ANSI.gray}○ OFFLINE (type ${ANSI.white}/start${ANSI.gray} to launch local server)${ANSI.reset}`;

  console.log(`  ${ANSI.bold}Mode:${ANSI.reset}       ${modeBadge}`);
  console.log(`  ${ANSI.bold}Model:${ANSI.reset}      ${cfg.model.name} ${modelStatus}`);
  console.log(`  ${ANSI.bold}Hardware:${ANSI.reset}   ${gpuDesc} | RAM: ${hw.system.totalRamGb} GB (${hw.system.freeRamGb} GB free)`);
  console.log(`  ${ANSI.bold}Safety:${ANSI.reset}     ${formatTrafficLight(plan.safety)}`);
  console.log(`  ${ANSI.bold}Engine:${ANSI.reset}     llama.cpp ${engineStatus}`);
  console.log(`  ${ANSI.bold}Server:${ANSI.reset}     ${serverBadge}`);
  console.log(
    `  ${ANSI.gray}────────────────────────────────────────────────────────────────────────────${ANSI.reset}`
  );
  console.log(
    `  ${ANSI.dim}Type ${ANSI.reset}${ANSI.cyan}/setup${ANSI.reset}${ANSI.dim} to configure, ${ANSI.reset}${ANSI.cyan}/start${ANSI.reset}${ANSI.dim} to launch vision server, ${ANSI.reset}${ANSI.cyan}/ide${ANSI.reset}${ANSI.dim} for IDE copy-paste, ${ANSI.reset}${ANSI.cyan}/help${ANSI.reset}${ANSI.dim} for all commands.${ANSI.reset}\n`
  );
}

/**
 * Creates a readline wrapper that supports interactive TTY prompts (with slash-command
 * tab completion) AND buffers piped non-TTY stdin lines without losing lines across awaits.
 */
function createPanelReader() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: Boolean(process.stdin.isTTY),
    completer: (line) => {
      const hits = SLASH_COMMANDS.map((c) => c.cmd).filter((c) => c.startsWith(line));
      return [hits.length ? hits : SLASH_COMMANDS.map((c) => c.cmd), line];
    }
  });

  const bufferedLines = [];
  const waitingResolvers = [];
  let closed = false;

  if (!process.stdin.isTTY) {
    rl.on('line', (line) => {
      if (waitingResolvers.length > 0) {
        const nextResolve = waitingResolvers.shift();
        nextResolve(String(line || '').trim());
      } else {
        bufferedLines.push(String(line || '').trim());
      }
    });
  }

  rl.on('close', () => {
    closed = true;
    while (waitingResolvers.length > 0) {
      const nextResolve = waitingResolvers.shift();
      nextResolve(null);
    }
  });

  return {
    rl,
    isClosed: () => closed,
    close: () => {
      if (!closed) rl.close();
    },
    ask: (promptText) => {
      if (!process.stdin.isTTY) {
        if (bufferedLines.length > 0) {
          process.stdout.write(promptText);
          const next = bufferedLines.shift();
          process.stdout.write(`${next}\n`);
          return Promise.resolve(next);
        }
        if (closed) {
          return Promise.resolve(null);
        }
        process.stdout.write(promptText);
        return new Promise((resolve) => {
          waitingResolvers.push(resolve);
        });
      }

      if (closed) return Promise.resolve(null);
      return new Promise((resolve) => {
        const onClose = () => resolve(null);
        rl.once('close', onClose);
        rl.question(promptText, (answer) => {
          rl.removeListener('close', onClose);
          resolve(String(answer || '').trim());
        });
      });
    }
  };
}

/**
 * Helper to ask a single prompt question on a panel reader (or raw readline).
 */
function askLine(readerOrRl, promptText) {
  if (readerOrRl && typeof readerOrRl.ask === 'function') {
    return readerOrRl.ask(promptText);
  }
  return new Promise((resolve) => {
    readerOrRl.question(promptText, (answer) => {
      resolve(String(answer || '').trim());
    });
  });
}

/**
 * Prints ready-to-copy-paste installation & execution instructions for AI coding IDEs.
 */
function printIdeCopyPasteInstructions() {
  const cfg = loadConfig();
  const repoDir = PROJECT_ROOT;

  console.log(`\n${ANSI.cyan}${ANSI.bold}============================================================================${ANSI.reset}`);
  console.log(`${ANSI.cyan}${ANSI.bold}  COPY-PASTE INSTRUCTIONS FOR AI CODING IDEs (HYBRID MODE)${ANSI.reset}`);
  console.log(`${ANSI.cyan}${ANSI.bold}============================================================================${ANSI.reset}\n`);

  console.log(`${ANSI.bold}1. Copy & Paste to Auto-Install Web-Vision via your AI Coding IDE${ANSI.reset}`);
  console.log(`${ANSI.gray}   (Works in Google Antigravity IDE / agy, Codex, Cursor, Claude Code, Windsurf, VS Code)${ANSI.reset}\n`);
  console.log(`${ANSI.green}----------------------------------------------------------------------------${ANSI.reset}`);
  console.log(
    [
      'Clone https://github.com/Alves404/Web-Vision.git (or open the local Web-Vision folder),',
      'detect my GPU/CPU/RAM hardware profile with `node src/hardware-detector.js`,',
      'for Codex use the trusted project .codex/config.toml (see docs/CODEX.md), otherwise configure MCP via `npm run setup:mcp`,',
      'install the matching hardware-accelerated llama.cpp engine via `npm run setup:engine`,',
      'download the pinned official Moondream 2 Q4_K vision stack (`npm run download:models`),',
      'verify everything with `npm run doctor`, and start the local vision server on port 5001.'
    ].join('\n')
  );
  console.log(`${ANSI.green}----------------------------------------------------------------------------${ANSI.reset}\n`);

  console.log(`${ANSI.bold}2. Copy & Paste to Run Live Visual Web Automation (Up to 99% Token Savings)${ANSI.reset}`);
  console.log(`${ANSI.gray}   (Active Mode: ${cfg.mode.toUpperCase()} | Local Endpoint: http://${cfg.server.host}:${cfg.server.port})${ANSI.reset}\n`);
  console.log(`${ANSI.brightCyan}----------------------------------------------------------------------------${ANSI.reset}`);
  console.log(
    [
      `Act as an Autonomous Visual QA Pilot executing the Web-Vision Hybrid Protocol (${repoDir}).`,
      'Target URL: [PASTE_TARGET_URL_HERE]',
      '',
      'MANDATORY FOREGROUND & ZERO-CLOUD-VISION-TOKEN DIRECTIVES:',
      '1. NEVER execute in headless mode or background tabs. Open the page with',
      '   `new_page({ url: "...", background: false })` and IMMEDIATELY run',
      '   `select_page({ pageId, bringToFront: true })` and `resize_page({ pageId, width: 1280, height: 720 })`.',
      '2. Inject `src/qa-task-runner.js` and `src/dom-extractor.js` into the active tab.',
      '3. For each step: capture `./current_capture.png` locally, save window.extractDOMSnapshot(30) via evaluate_script filePath to `./current_dom.json`,',
      '   and run local vision inference via:',
      '   `node src/vision-bridge.js "./current_capture.png" "<goal>" --dom "./current_dom.json" --compact`',
      '4. Stop on abstention or failed verification. Click validated targets live on screen using `window.highlightAndSelect` with verify: true',
      '   and use explicit intent for submit or confirm with `window.advanceWithVisualFeedback`.',
      '5. Do NOT dump answer keys in chat; output only concise 1-line progress logs per step.'
    ].join('\n')
  );
  console.log(`${ANSI.brightCyan}----------------------------------------------------------------------------${ANSI.reset}\n`);
}

/**
 * Handles theHardware Safety Traffic Light confirmation flow during custom or pinned model selection.
 * Returns { approved: boolean, forcedOverride: boolean, switchToOfficial: boolean }.
 */
async function confirmHardwareSafety(rl, modelTitle, safety, cliForce = false) {
  console.log(`\n  ${ANSI.bold}Hardware Compatibility Check for:${ANSI.reset} ${modelTitle}`);
  console.log(`  - Verdict:             ${formatTrafficLight(safety)}`);
  console.log(`  - Details:             ${safety.reason}`);
  console.log(`  - Guidance:            ${safety.recommendation}`);

  if (!safety.blocked) {
    return { approved: true, forcedOverride: false, switchToOfficial: false };
  }

  if (cliForce) {
    console.log(
      `\n  ${ANSI.yellow}[!] --force flag active: bypassing RED hardware safety block at user's risk.${ANSI.reset}`
    );
    return { approved: true, forcedOverride: true, switchToOfficial: false };
  }

  console.log(`\n  ${ANSI.red}${ANSI.bold}┌──────────────────────────────────────────────────────────────────────┐${ANSI.reset}`);
  console.log(`  ${ANSI.red}${ANSI.bold}│  HARDWARE PROTECTION ACTIVE — MODEL BLOCKED BY DEFAULT               │${ANSI.reset}`);
  console.log(`  ${ANSI.red}${ANSI.bold}│  Loading this model risks freezing your OS, browser, or GPU driver.  │${ANSI.reset}`);
  console.log(`  ${ANSI.red}${ANSI.bold}└──────────────────────────────────────────────────────────────────────┘${ANSI.reset}`);
  console.log(`  Choose how to proceed:`);
  console.log(
    `    ${ANSI.brightGreen}[1]${ANSI.reset} Switch to Official Pinned Moondream 2 Q4_K (~877 MB text + ~868 MB mmproj) ${ANSI.green}(Recommended)${ANSI.reset}`
  );
  console.log(`    ${ANSI.cyan}[2]${ANSI.reset} Cancel and choose a smaller custom model`);
  console.log(
    `    ${ANSI.red}[3]${ANSI.reset} Advanced Override — Confirm ${ANSI.bold}FORCE${ANSI.reset} to assume full hardware freeze risk`
  );

  const choice = await askLine(rl, `\n  Select option [1/2/3] (default: 1): `);
  if (!choice || choice === '1') {
    return { approved: false, forcedOverride: false, switchToOfficial: true };
  }
  if (choice === '3') {
    const confirmWord = await askLine(
      rl,
      `  ${ANSI.red}Type FORCE in uppercase to bypass hardware protection: ${ANSI.reset}`
    );
    if (confirmWord === 'FORCE') {
      console.log(`  ${ANSI.yellow}[!] Hardware guardrail overridden by explicit user confirmation.${ANSI.reset}`);
      return { approved: true, forcedOverride: true, switchToOfficial: false };
    }
    console.log(`  ${ANSI.gray}Confirmation did not match FORCE. Keeping hardware protection active.${ANSI.reset}`);
  }

  return { approved: false, forcedOverride: false, switchToOfficial: false };
}

/**
 * Interactive Model Selection Flow (/model and Step 3 of /setup):
 * Asks if the user has a preferred local AI.
 * - If NO: installs pinned official Moondream 2 Q4_K stack.
 * - If YES: lets them paste a download link (GGUF / HF repo) or local directory,
 *   verifies GPU/CPU/RAM compatibility, and downloads/links weights safely.
 */
async function runModelSelectionWizard(rl, hwProfile, options = {}) {
  const cliForce = Boolean(options.force);

  console.log(`\n${ANSI.cyan}${ANSI.bold}── Local Vision AI Model Configuration ─────────────────────────────────────${ANSI.reset}`);
  console.log(`  Official Pinned Default Stack (High QA accuracy, ultra-low < 2.2 GB RAM/VRAM):`);
  console.log(`    • Text Model:       ${ANSI.green}models/${OFFICIAL_MODEL.textFilename}${ANSI.reset} (~877 MB, ${OFFICIAL_MODEL.textOriginRepo})`);
  console.log(`    • Vision Projector: ${ANSI.green}models/${OFFICIAL_MODEL.mmprojFilename}${ANSI.reset} (~868 MB, ${OFFICIAL_MODEL.mmprojOriginRepo})`);
  console.log(`    • Chat Template:    ${ANSI.green}${OFFICIAL_MODEL.templateRelPath}${ANSI.reset}\n`);

  const hasCustomAns = await askLine(
    rl,
    `  Do you already have a preferred local AI model (GGUF) to use instead? [y/N]: `
  );
  const wantsCustom = /^y(?:es)?$/i.test(hasCustomAns);

  if (!wantsCustom) {
    const officialSafety = assessModelCompatibility(
      OFFICIAL_MODEL.approxTextBytes,
      OFFICIAL_MODEL.approxMmprojBytes,
      hwProfile
    );
    const gate = await confirmHardwareSafety(rl, OFFICIAL_MODEL.name, officialSafety, cliForce);
    if (!gate.approved && !gate.switchToOfficial) {
      console.log(`  ${ANSI.yellow}[!] Model setup skipped.${ANSI.reset}`);
      return null;
    }

    const dlNow = await askLine(
      rl,
      `\n  Download/verify pinned Moondream 2 Q4_K weights in models/ now? [Y/n]: `
    );
    if (!/^n(?:o)?$/i.test(dlNow)) {
      return installOfficialMoondream({ forcedOverride: gate.forcedOverride });
    }

    const saved = saveConfig({
      model: {
        source: OFFICIAL_MODEL.id,
        name: OFFICIAL_MODEL.name,
        modelPath: OFFICIAL_MODEL.textRelPath,
        mmprojPath: OFFICIAL_MODEL.mmprojRelPath,
        chatTemplatePath: OFFICIAL_MODEL.templateRelPath,
        customUrl: null,
        customMmprojUrl: null,
        customDirectory: null,
        forcedOverride: gate.forcedOverride
      }
    });
    console.log(`  ${ANSI.green}[OK] Pinned Moondream 2 Q4_K configured. Run "npm run download:models" anytime.${ANSI.reset}`);
    return { config: saved };
  }

  // User answered YES -> Ask Link vs Local Directory
  console.log(`\n  How would you like to provide your local AI model?`);
  console.log(`    ${ANSI.brightCyan}[1]${ANSI.reset} Paste a download link (Direct .gguf URL or Hugging Face repository link)`);
  console.log(`    ${ANSI.brightCyan}[2]${ANSI.reset} Paste a local directory or .gguf file path already on this computer`);
  console.log(`    ${ANSI.gray}[3]${ANSI.reset} Use the Official Pinned Moondream 2 Q4_K stack instead`);

  const sourceChoice = await askLine(rl, `\n  Select option [1/2/3] (default: 1): `);
  if (sourceChoice === '3') {
    return installOfficialMoondream({ forcedOverride: false });
  }

  if (sourceChoice === '2') {
    const rawDir = await askLine(
      rl,
      `  Paste the local directory or .gguf file path: `
    );
    let scan;
    try {
      scan = scanLocalModelDirectory(rawDir);
    } catch (err) {
      console.log(`  ${ANSI.red}[ERROR] ${err.message}${ANSI.reset}`);
      return null;
    }

    if (scan.models.length === 0) {
      console.log(`  ${ANSI.red}[ERROR] No .gguf model files found in "${scan.baseDir}".${ANSI.reset}`);
      return null;
    }

    const selectedProjector = scan.projectors[0] || null;
    const projBytes = selectedProjector ? selectedProjector.sizeBytes : 0;

    let chosenModel = scan.models[0];
    if (scan.models.length > 1 && !scan.explicitModelFile) {
      console.log(`\n  Found ${scan.models.length} GGUF models in "${scan.baseDir}":`);
      scan.models.forEach((m, idx) => {
        const verdict = assessModelCompatibility(m.sizeBytes, projBytes, hwProfile);
        const tag =
          verdict.level === 'green'
            ? `${ANSI.green}[GREEN]${ANSI.reset}`
            : verdict.level === 'yellow'
            ? `${ANSI.yellow}[YELLOW]${ANSI.reset}`
            : `${ANSI.red}[RED - HEAVY]${ANSI.reset}`;
        console.log(`    [${idx + 1}] ${m.filename} (${m.sizeLabel}) ${tag}`);
      });
      const pickIdx = parseInt(
        await askLine(rl, `  Select model number [1-${scan.models.length}] (default: 1): `),
        10
      );
      if (Number.isFinite(pickIdx) && pickIdx >= 1 && pickIdx <= scan.models.length) {
        chosenModel = scan.models[pickIdx - 1];
      }
    }

    if (selectedProjector) {
      console.log(`  ${ANSI.green}[+] Auto-detected vision projector: ${selectedProjector.filename} (${selectedProjector.sizeLabel})${ANSI.reset}`);
    }
    const selectedTemplate = scan.templates[0] || null;
    if (selectedTemplate) {
      console.log(`  ${ANSI.green}[+] Auto-detected chat template: ${selectedTemplate.filename}${ANSI.reset}`);
    }

    const safety = assessModelCompatibility(chosenModel.sizeBytes, projBytes, hwProfile);
    const gate = await confirmHardwareSafety(rl, chosenModel.filename, safety, cliForce);
    if (gate.switchToOfficial) {
      return installOfficialMoondream({ forcedOverride: false });
    }
    if (!gate.approved) {
      return null;
    }

    const saved = saveConfig({
      model: {
        source: 'custom-directory',
        name: chosenModel.filename,
        modelPath: toPortablePath(chosenModel.fullPath, PROJECT_ROOT),
        mmprojPath: selectedProjector ? toPortablePath(selectedProjector.fullPath, PROJECT_ROOT) : null,
        chatTemplatePath: selectedTemplate ? toPortablePath(selectedTemplate.fullPath, PROJECT_ROOT) : null,
        customUrl: null,
        customMmprojUrl: null,
        customDirectory: scan.baseDir,
        forcedOverride: gate.forcedOverride
      }
    });

    console.log(`  ${ANSI.brightGreen}[OK] Linked local model: ${chosenModel.fullPath}${ANSI.reset}`);
    return { config: saved };
  }

  // Option 1: Download Link (Direct .gguf or Hugging Face repo)
  const rawUrl = await askLine(
    rl,
    `  Paste the model download link (.gguf URL or Hugging Face repo): `
  );

  let parsedLink;
  try {
    parsedLink = parseModelLinkInput(rawUrl);
  } catch (err) {
    console.log(`  ${ANSI.red}[ERROR] ${err.message}${ANSI.reset}`);
    return null;
  }

  let targetModelUrl = null;
  let targetModelFilename = null;
  let targetModelBytes = 0;
  let targetMmprojUrl = null;
  let targetMmprojFilename = null;
  let targetMmprojBytes = 0;

  if (parsedLink.kind === 'hf-repo') {
    console.log(`  ${ANSI.cyan}[*] Inspecting Hugging Face repository "${parsedLink.repoId}"...${ANSI.reset}`);
    let repoInfo;
    try {
      repoInfo = await inspectHuggingFaceRepo(parsedLink.repoId, parsedLink.branch || 'main');
    } catch (err) {
      console.log(`  ${ANSI.red}[ERROR] Could not query Hugging Face repo: ${err.message}${ANSI.reset}`);
      return null;
    }

    if (repoInfo.models.length === 0) {
      console.log(`  ${ANSI.red}[ERROR] No .gguf model files found in ${parsedLink.repoId}.${ANSI.reset}`);
      return null;
    }

    if (repoInfo.projectors.length > 0) {
      const proj = repoInfo.projectors[0];
      targetMmprojUrl = proj.url;
      targetMmprojFilename = proj.filename;
      targetMmprojBytes = proj.sizeBytes;
      console.log(`  ${ANSI.green}[+] Found vision projector in repo: ${proj.filename} (${proj.sizeLabel})${ANSI.reset}`);
    }

    console.log(`\n  Available GGUF quantizations in ${parsedLink.repoId}:`);
    repoInfo.models.forEach((m, idx) => {
      const verdict = assessModelCompatibility(m.sizeBytes, targetMmprojBytes, hwProfile);
      const tag =
        verdict.level === 'green'
          ? `${ANSI.green}[GREEN - Safe]${ANSI.reset}`
          : verdict.level === 'yellow'
          ? `${ANSI.yellow}[YELLOW - Auto-Throttled]${ANSI.reset}`
          : `${ANSI.red}[RED - Exceeds Safe Hardware Budget]${ANSI.reset}`;
      console.log(`    [${idx + 1}] ${m.filename} (${m.sizeLabel}) ${tag}`);
    });

    const pickStr = await askLine(
      rl,
      `\n  Select quantization [1-${repoInfo.models.length}] (default: 1): `
    );
    const pickIdx = parseInt(pickStr, 10);
    const chosen =
      Number.isFinite(pickIdx) && pickIdx >= 1 && pickIdx <= repoInfo.models.length
        ? repoInfo.models[pickIdx - 1]
        : repoInfo.models[0];

    targetModelUrl = chosen.url;
    targetModelFilename = chosen.filename;
    targetModelBytes = chosen.sizeBytes;
  } else {
    targetModelUrl = parsedLink.url;
    targetModelFilename = parsedLink.filename;
    console.log(`  ${ANSI.cyan}[*] Probing remote model size before downloading...${ANSI.reset}`);
    const probe = await probeRemoteFileSize(targetModelUrl);
    targetModelBytes = probe.sizeBytes || 0;
    console.log(
      `  ${ANSI.gray}    Detected size: ${targetModelBytes > 0 ? formatBytes(targetModelBytes) : 'Unknown (chunked stream)'}${ANSI.reset}`
    );

    const optMmproj = await askLine(
      rl,
      `  Optional: Paste vision projector (mmproj .gguf) URL, or press Enter if none: `
    );
    if (optMmproj) {
      const parsedProj = parseModelLinkInput(optMmproj);
      if (parsedProj.kind === 'direct-url') {
        targetMmprojUrl = parsedProj.url;
        targetMmprojFilename = parsedProj.filename;
        const projProbe = await probeRemoteFileSize(targetMmprojUrl);
        targetMmprojBytes = projProbe.sizeBytes || 0;
      }
    }
  }

  const safety = assessModelCompatibility(targetModelBytes, targetMmprojBytes, hwProfile);
  const gate = await confirmHardwareSafety(rl, targetModelFilename, safety, cliForce);
  if (gate.switchToOfficial) {
    return installOfficialMoondream({ forcedOverride: false });
  }
  if (!gate.approved) {
    return null;
  }

  const modelsDir = path.join(PROJECT_ROOT, 'models');
  const destModelPath = path.join(modelsDir, targetModelFilename);
  let destMmprojPath = null;

  console.log(`\n  ${ANSI.cyan}[>] Downloading custom model into models/${targetModelFilename}...${ANSI.reset}`);
  await downloadFileWithProgress(targetModelUrl, destModelPath, { label: targetModelFilename });

  if (targetMmprojUrl && targetMmprojFilename) {
    destMmprojPath = path.join(modelsDir, targetMmprojFilename);
    console.log(`  ${ANSI.cyan}[>] Downloading vision projector into models/${targetMmprojFilename}...${ANSI.reset}`);
    await downloadFileWithProgress(targetMmprojUrl, destMmprojPath, { label: targetMmprojFilename });
  }

  const saved = saveConfig({
    model: {
      source: 'custom-url',
      name: targetModelFilename,
      modelPath: toPortablePath(destModelPath, PROJECT_ROOT),
      mmprojPath: destMmprojPath ? toPortablePath(destMmprojPath, PROJECT_ROOT) : null,
      chatTemplatePath: null,
      customUrl: targetModelUrl,
      customMmprojUrl: targetMmprojUrl,
      customDirectory: null,
      forcedOverride: gate.forcedOverride
    }
  });

  console.log(`  ${ANSI.brightGreen}[OK] Custom model downloaded and verified: ${destModelPath}${ANSI.reset}`);
  return { config: saved };
}

/**
 * Full Guided Onboarding Wizard (/setup or --setup).
 */
async function runSetupWizard(rl, options = {}) {
  console.log(`\n${ANSI.brightCyan}${ANSI.bold}============================================================================${ANSI.reset}`);
  console.log(`${ANSI.brightCyan}${ANSI.bold}  WEB-VISION v${pkg.version} — INTERACTIVE HYBRID & HARDWARE SETUP WIZARD${ANSI.reset}`);
  console.log(`${ANSI.brightCyan}${ANSI.bold}============================================================================${ANSI.reset}`);

  // 1. Hardware Scan
  const hw = evaluateHardwareProfile();
  saveProfile(hw);
  const gpuSummary = hw.gpu.primary
    ? `[${hw.gpu.primary.vendor}] ${hw.gpu.primary.name} (${hw.gpu.primary.vramGb} GB VRAM)`
    : `CPU-Only (${hw.system.cpuModel})`;

  console.log(`\n${ANSI.bold}Step 1/4 — Detected Host Hardware:${ANSI.reset}`);
  console.log(`  • OS / Arch:   ${hw.system.platform} (${hw.system.arch})`);
  console.log(`  • Processor:   ${hw.system.cpuModel} (${hw.system.logicalCores} threads -> ${hw.system.safeThreads} safe workers)`);
  console.log(`  • Memory:      ${hw.system.totalRamGb} GB RAM (${hw.system.freeRamGb} GB free)`);
  console.log(`  • Accelerator: ${gpuSummary}`);
  console.log(`  • Assigned:    ${ANSI.magenta}${hw.profile.tierName}${ANSI.reset} [Backend: ${ANSI.green}${hw.profile.backend.toUpperCase()}${ANSI.reset}]`);

  // 2. Mode Selection (Hybrid vs Standalone)
  console.log(`\n${ANSI.bold}Step 2/4 — Select Operation Mode:${ANSI.reset}`);
  console.log(
    `  ${ANSI.brightCyan}[1]${ANSI.reset} ${ANSI.bold}Hybrid Extension Mode (Recommended)${ANSI.reset} — Acts as local visual eyes for your`
  );
  console.log(`      primary AI IDE (Antigravity, Codex, Cursor, Claude Code, Windsurf, Copilot).`);
  console.log(`      ${ANSI.green}Eliminates cloud image uploads for up to 99% token savings.${ANSI.reset}`);
  console.log(
    `  ${ANSI.brightMagenta}[2]${ANSI.reset} ${ANSI.bold}Standalone Local Mode${ANSI.reset} — 100% self-hosted local vision execution (0 cloud tokens).`
  );

  const modeAns = await askLine(rl, `\n  Choose mode [1/2] (default: 1 - Hybrid): `);
  const selectedMode = modeAns === '2' ? 'standalone' : 'hybrid';
  let selectedIde = 'antigravity';

  if (selectedMode === 'hybrid') {
    console.log(`\n  Which primary AI Coding IDE / CLI will Web-Vision extend?`);
    console.log(`    [1] Google Antigravity IDE / agy CLI (Recommended)`);
    console.log(`    [2] Cursor`);
    console.log(`    [3] Claude Code`);
    console.log(`    [4] Windsurf`);
    console.log(`    [5] VS Code (GitHub Copilot)`);
    console.log("    [6] OpenAI Codex (CLI / IDE)");
    const ideAns = await askLine(rl, `  Select IDE [1-6] (default: 1): `);
    const ideMap = {
      '1': 'antigravity',
      '2': 'cursor',
      '3': 'claude-code',
      '4': 'windsurf',
      '5': 'vscode-copilot',
      '6': 'codex'
    };
    selectedIde = ideMap[ideAns] || 'antigravity';
  }

  saveConfig({ mode: selectedMode, primaryIde: selectedIde });

  // 3. Local AI Model Selection
  console.log(`\n${ANSI.bold}Step 3/4 — Local Vision AI Model Selection:${ANSI.reset}`);
  await runModelSelectionWizard(rl, hw, options);

  // 4. Engine & Hybrid MCP Provisioning
  console.log(`\n${ANSI.bold}Step 4/4 — Local Inference Engine & Hybrid MCP Setup:${ANSI.reset}`);
  if (selectedMode === 'hybrid') {
    const { setupMcp } = require('../scripts/setup-mcp');
    setupMcp();
  }

  const existingBin = resolveLlamaBinary();
  if (existingBin) {
    console.log(`  ${ANSI.brightGreen}[OK] llama-server engine already available at: ${existingBin}${ANSI.reset}`);
  } else {
    const installEngAns = await askLine(
      rl,
      `  Install hardware-matched llama.cpp engine (${hw.profile.backend.toUpperCase()}) into engine/ now? [Y/n]: `
    );
    if (!/^n(?:o)?$/i.test(installEngAns)) {
      const { setupEngine } = require('../scripts/setup-engine');
      await setupEngine({ backend: hw.profile.backend });
    }
  }

  console.log(`\n${ANSI.brightGreen}${ANSI.bold}✓ Setup complete! Configuration saved to config/web-vision.json.${ANSI.reset}`);
  console.log(`  • Launch local server: type ${ANSI.cyan}/start${ANSI.reset} (or run ${ANSI.cyan}npm run start:auto${ANSI.reset})`);
  console.log(`  • Copy IDE prompt:     type ${ANSI.cyan}/ide${ANSI.reset}\n`);
}

/**
 * Interactive persistent REPL session (`web-vision ❯`).
 */
async function startInteractivePanel(options = {}) {
  await playIntroAnimation({ noAnim: options.noAnim });

  let managedServer = null;

  const stopManagedServer = () => {
    if (managedServer && !managedServer.killed) {
      try {
        managedServer.kill('SIGTERM');
      } catch (e) {}
      managedServer = null;
    }
  };

  process.on('exit', stopManagedServer);

  const reader = createPanelReader();

  await renderDashboardHeader(managedServer);

  // If first run (no config/web-vision.json yet), offer guided setup right away
  if (!hasSavedConfig() && process.stdin.isTTY) {
    const runFirst = await askLine(
      reader,
      `  ${ANSI.brightCyan}[First Run Detected]${ANSI.reset} Start the 1-minute guided Hybrid & Hardware setup now? [Y/n]: `
    );
    if (runFirst !== null && !/^n(?:o)?$/i.test(runFirst)) {
      await runSetupWizard(reader, options);
    }
  }

  let running = true;
  while (running) {
    const cfg = loadConfig();
    const modeTag = cfg.mode === 'hybrid' ? `${ANSI.cyan}hybrid${ANSI.reset}` : `${ANSI.magenta}local${ANSI.reset}`;
    const raw = await askLine(reader, `${ANSI.bold}web-vision${ANSI.reset} (${modeTag}) ${ANSI.brightCyan}❯${ANSI.reset} `);
    if (raw === null) {
      stopManagedServer();
      break;
    }
    const cmdLine = raw.trim();
    if (!cmdLine) continue;

    const [cmdRaw, ...cmdArgs] = cmdLine.split(/\s+/);
    const cmd = cmdRaw.startsWith('/') ? cmdRaw.toLowerCase() : `/${cmdRaw.toLowerCase()}`;

    try {
      switch (cmd) {
        case '/help':
        case '/?': {
          console.log(`\n${ANSI.bold}Available Slash Commands:${ANSI.reset}`);
          for (const item of SLASH_COMMANDS) {
            console.log(`  ${ANSI.brightCyan}${item.cmd.padEnd(14)}${ANSI.reset} ${item.desc}`);
          }
          console.log('');
          break;
        }

        case '/status': {
          await renderDashboardHeader(managedServer);
          break;
        }

        case '/clear': {
          if (process.stdout.isTTY) process.stdout.write(ANSI.clearScreen);
          await renderDashboardHeader(managedServer);
          break;
        }

        case '/setup': {
          await runSetupWizard(reader, { force: options.force || cmdArgs.includes('--force') });
          break;
        }

        case '/model': {
          const hw = evaluateHardwareProfile();
          await runModelSelectionWizard(reader, hw, {
            force: options.force || cmdArgs.includes('--force')
          });
          break;
        }

        case '/mode': {
          const nextMode =
            cmdArgs[0] && ['hybrid', 'standalone'].includes(cmdArgs[0].toLowerCase())
              ? cmdArgs[0].toLowerCase()
              : cfg.mode === 'hybrid'
              ? 'standalone'
              : 'hybrid';
          saveConfig({ mode: nextMode });
          console.log(
            `  ${ANSI.brightGreen}[OK] Operation mode switched to: ${nextMode.toUpperCase()}${ANSI.reset}\n`
          );
          if (nextMode === 'hybrid') {
            const { setupMcp } = require('../scripts/setup-mcp');
            setupMcp();
          }
          break;
        }

        case '/hardware': {
          const hw = evaluateHardwareProfile();
          const plan = buildLlamaArgs(hw);
          saveProfile(hw);
          console.log(`\n  ${ANSI.bold}CPU:${ANSI.reset}      ${hw.system.cpuModel} (${hw.system.logicalCores} threads -> ${hw.system.safeThreads} safe workers)`);
          console.log(`  ${ANSI.bold}RAM:${ANSI.reset}      ${hw.system.totalRamGb} GB total (${hw.system.freeRamGb} GB free)`);
          console.log(
            `  ${ANSI.bold}GPU:${ANSI.reset}      ${
              hw.gpu.primary ? `${hw.gpu.primary.name} (${hw.gpu.primary.vramGb} GB VRAM)` : 'None (CPU Mode)'
            }`
          );
          console.log(`  ${ANSI.bold}Profile:${ANSI.reset}  ${hw.profile.tierName} [${hw.profile.backend.toUpperCase()}]`);
          console.log(`  ${ANSI.bold}Safety:${ANSI.reset}   ${formatTrafficLight(plan.safety)}`);
          console.log(`  ${ANSI.bold}Reason:${ANSI.reset}   ${plan.safety.reason}\n`);
          break;
        }

        case '/mcp': {
          const { setupMcp } = require('../scripts/setup-mcp');
          setupMcp();
          break;
        }

        case '/ide': {
          printIdeCopyPasteInstructions();
          break;
        }

        case '/doctor': {
          const { runDiagnostics } = require('../scripts/doctor');
          await runDiagnostics();
          break;
        }

        case '/benchmark': {
          const { runBenchmarkSuite } = require('../scripts/benchmark');
          await runBenchmarkSuite({ writeDocs: cmdArgs.includes('--write-docs') });
          break;
        }

        case '/start': {
          const alreadyUp = await probeServerOnline(cfg.server.host, cfg.server.port);
          if (alreadyUp) {
            console.log(
              `  ${ANSI.brightGreen}[OK] Vision server is already active at http://${cfg.server.host}:${cfg.server.port}${ANSI.reset}\n`
            );
            break;
          }

          const hw = evaluateHardwareProfile();
          const plan = buildLlamaArgs(hw, { config: cfg });
          const llamaBin = resolveLlamaBinary();
          const allowForce = options.force || cmdArgs.includes('--force') || cfg.model.forcedOverride;

          if (plan.safety.blocked && !allowForce) {
            const gate = await confirmHardwareSafety(reader, cfg.model.name, plan.safety, false);
            if (gate.switchToOfficial) {
              await installOfficialMoondream({ forcedOverride: false });
            } else if (!gate.approved) {
              break;
            }
          }

          if (!llamaBin) {
            console.log(`  ${ANSI.yellow}[!] llama-server binary not installed yet. Run /setup first.${ANSI.reset}\n`);
            break;
          }

          const refreshedPlan = buildLlamaArgs(hw, { config: loadConfig() });
          if (!refreshedPlan.modelFile || !fs.existsSync(refreshedPlan.modelFile)) {
            console.log(`  ${ANSI.yellow}[!] Model weights not found at ${refreshedPlan.modelFile}. Run /setup first.${ANSI.reset}\n`);
            break;
          }

          const libEnv = { ...process.env };
          const engineDir = path.dirname(llamaBin);
          if (os.platform() === 'linux') {
            libEnv.LD_LIBRARY_PATH = libEnv.LD_LIBRARY_PATH
              ? `${engineDir}:${libEnv.LD_LIBRARY_PATH}`
              : engineDir;
          } else if (os.platform() === 'darwin') {
            libEnv.DYLD_LIBRARY_PATH = libEnv.DYLD_LIBRARY_PATH
              ? `${engineDir}:${libEnv.DYLD_LIBRARY_PATH}`
              : engineDir;
          }

          console.log(`  ${ANSI.cyan}[>] Launching local vision server on http://${refreshedPlan.host}:${refreshedPlan.port}...${ANSI.reset}`);
          const logPath = path.join(PROJECT_ROOT, 'llama-server.log');
          const logFd = fs.openSync(logPath, 'a');

          managedServer = spawn(llamaBin, refreshedPlan.args, {
            cwd: PROJECT_ROOT,
            env: libEnv,
            stdio: ['ignore', logFd, logFd]
          });

          managedServer.on('exit', () => {
            managedServer = null;
          });

          // Wait briefly for server readiness
          let ready = false;
          for (let attempt = 0; attempt < 16; attempt += 1) {
            await sleep(400);
            ready = await probeServerOnline(refreshedPlan.host, refreshedPlan.port);
            if (ready) break;
          }

          if (ready) {
            console.log(
              `  ${ANSI.brightGreen}[OK] Vision server ONLINE at http://${refreshedPlan.host}:${refreshedPlan.port} (logs: llama-server.log)${ANSI.reset}\n`
            );
          } else {
            console.log(
              `  ${ANSI.yellow}[INFO] Server process started in background (warming up model weights — check /status or llama-server.log).${ANSI.reset}\n`
            );
          }
          break;
        }

        case '/stop': {
          if (managedServer) {
            stopManagedServer();
            console.log(`  ${ANSI.green}[OK] Managed background vision server stopped.${ANSI.reset}\n`);
          } else {
            console.log(`  ${ANSI.gray}[INFO] No server process is currently managed by this panel session.${ANSI.reset}\n`);
          }
          break;
        }

        case '/exit':
        case '/quit':
        case '/q': {
          stopManagedServer();
          running = false;
          break;
        }

        default: {
          console.log(
            `  ${ANSI.yellow}Unknown command "${cmdRaw}". Type ${ANSI.cyan}/help${ANSI.yellow} to see available slash commands.${ANSI.reset}\n`
          );
          break;
        }
      }
    } catch (cmdErr) {
      console.error(`  ${ANSI.red}[ERROR] ${cmdErr.message}${ANSI.reset}\n`);
    }
  }

  reader.close();
  console.log(`  ${ANSI.gray}Goodbye from Web-Vision.${ANSI.reset}`);
}

/**
 * Entry dispatcher supporting both non-interactive flags and interactive TUI mode.
 */
async function runCliEntry(args = []) {
  const noAnim = args.includes('--no-anim');
  const force = args.includes('--force');

  if (args.includes('--version') || args.includes('-v')) {
    console.log(`web-vision v${pkg.version}`);
    return;
  }

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Web-Vision CLI v${pkg.version} — Hybrid Local Vision Co-Processor & Control Panel

Usage:
  npm start                         Launch interactive agy-style CLI panel
  node bin/web-vision.js [options]

Options:
  --setup         Run interactive Hybrid/Model/Hardware setup wizard
  --hardware      Print detected GPU/CPU/RAM profile & Traffic Light verdict
  --doctor        Run pre-flight environment diagnostics
  --benchmark     Run hardware & 99% token-efficiency benchmark proof
  --ide           Print copy-paste setup & automation prompts for AI IDEs
  --start         Launch local vision server directly with adaptive tuning
  --force         Allow bypassing RED hardware safety blocks (advanced users)
  --no-anim       Skip ASCII entry boot animation
  --version, -v   Show CLI version
  --help, -h      Show this help message
`);
    return;
  }

  if (args.includes('--hardware')) {
    const hw = evaluateHardwareProfile();
    const plan = buildLlamaArgs(hw);
    saveProfile(hw);
    console.log(`Hardware Tier: ${hw.profile.tierName}`);
    console.log(`Backend:       ${hw.profile.backend.toUpperCase()}`);
    console.log(`Safety:        ${plan.safety.badge}`);
    console.log(`Details:       ${plan.safety.reason}`);
    return;
  }

  if (args.includes('--ide')) {
    printIdeCopyPasteInstructions();
    return;
  }

  if (args.includes('--doctor')) {
    const { runDiagnostics } = require('../scripts/doctor');
    await runDiagnostics();
    return;
  }

  if (args.includes('--benchmark')) {
    const { runBenchmarkSuite } = require('../scripts/benchmark');
    await runBenchmarkSuite({ writeDocs: args.includes('--write-docs') });
    return;
  }

  if (args.includes('--start')) {
    const detScript = path.join(PROJECT_ROOT, 'src', 'hardware-detector.js');
    const launchArgs = [detScript, '--launch'];
    if (force) launchArgs.push('--force');
    const child = spawn(process.execPath, launchArgs, { stdio: 'inherit', cwd: PROJECT_ROOT });
    await new Promise((resolve) => child.on('exit', resolve));
    return;
  }

  if (args.includes('--setup')) {
    await playIntroAnimation({ noAnim });
    const setupReader = createPanelReader();
    try {
      await runSetupWizard(setupReader, { force });
    } finally {
      setupReader.close();
    }
    return;
  }

  await startInteractivePanel({ noAnim, force });
}

module.exports = {
  SLASH_COMMANDS,
  ASCII_LOGO_LINES,
  playIntroAnimation,
  renderDashboardHeader,
  printIdeCopyPasteInstructions,
  runSetupWizard,
  runModelSelectionWizard,
  startInteractivePanel,
  runCliEntry,
  probeServerOnline
};
