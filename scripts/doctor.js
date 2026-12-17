/**
 * Web-Vision v2.0 Environment Doctor & Pre-Flight Diagnostics Tool
 *
 * Verifies all prerequisites for Hybrid & Standalone execution across
 * Linux, macOS, and Windows:
 * 1. Node.js runtime (v18+)
 * 2. Active Mode & Model configuration (config/web-vision.json)
 * 3. Hardware Compatibility Traffic Light verdict
 * 4. Google Chrome / Chromium installation
 * 5. llama.cpp local inference engine binary
 * 6. Vision model weights & template files
 * 7. Foreground Chrome DevTools MCP & global skill sync (Hybrid Mode)
 * 8. Active local vision server status (:5001)
 */

'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawnSync } = require('child_process');

const { PROJECT_ROOT, loadConfig, resolveModelPaths } = require('../src/config-store');
const {
  evaluateHardwareProfile,
  buildLlamaArgs,
  resolveLlamaBinary
} = require('../src/hardware-detector');

const cyan = '\x1b[36m';
const green = '\x1b[32m';
const yellow = '\x1b[33m';
const red = '\x1b[31m';
const bold = '\x1b[1m';
const reset = '\x1b[0m';

function findChromePath() {
  const platform = os.platform();

  if (platform === 'win32') {
    const candidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
      path.join(process.env.PROGRAMFILES || '', 'Google\\Chrome\\Application\\chrome.exe'),
      path.join(process.env['PROGRAMFILES(X86)'] || '', 'Google\\Chrome\\Application\\chrome.exe')
    ];

    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }

    try {
      const res = spawnSync('where.exe', ['chrome.exe'], { encoding: 'utf8' });
      if (!res.error && res.status === 0 && res.stdout) {
        return res.stdout.trim().split('\n')[0].trim();
      }
    } catch (e) {}
  } else if (platform === 'darwin') {
    const macCandidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    ];
    for (const m of macCandidates) {
      if (fs.existsSync(m)) return m;
    }
  } else {
    for (const bin of [
      'google-chrome',
      'google-chrome-stable',
      'chromium',
      'chromium-browser',
      'brave-browser'
    ]) {
      try {
        const res = spawnSync('which', [bin], { encoding: 'utf8' });
        if (!res.error && res.status === 0 && res.stdout) {
          return res.stdout.trim();
        }
      } catch (e) {}
    }
  }

  return null;
}

function checkVisionServer(host = '127.0.0.1', port = 5001) {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: host,
        port,
        path: '/health',
        timeout: 1500
      },
      (res) => {
        res.resume();
        resolve({
          running: res.statusCode >= 200 && res.statusCode < 500,
          status: res.statusCode
        });
      }
    );

    // Fix hostname typo smoothly via explicit options object
    req.on('error', () => resolve({ running: false }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ running: false });
    });
  });
}

function checkLocalServer(host = '127.0.0.1', port = 5001) {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: host,
        port,
        path: '/v1/models',
        timeout: 1500
      },
      (res) => {
        res.resume();
        resolve({
          running: res.statusCode >= 200 && res.statusCode < 500,
          status: res.statusCode
        });
      }
    );

    req.on('error', () => resolve({ running: false }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ running: false });
    });
  });
}

async function runDiagnostics() {
  const cfg = loadConfig();
  const hw = evaluateHardwareProfile();
  const plan = buildLlamaArgs(hw, { config: cfg });
  const resolved = resolveModelPaths(cfg);

  console.log(`
${cyan}${bold}============================================================================${reset}
${cyan}${bold}  WEB-VISION v2.0 — ENVIRONMENT DIAGNOSTICS & PRE-FLIGHT DOCTOR${reset}
${cyan}${bold}============================================================================${reset}
`);

  let allOk = true;

  // 1. Node.js Version
  const nodeVer = process.version;
  const major = parseInt(nodeVer.replace(/^v/, '').split('.')[0], 10);
  if (major >= 18) {
    console.log(` ${green}[OK]${reset} Node.js Runtime: ${nodeVer} (${os.platform()}/${os.arch()})`);
  } else {
    console.log(` ${red}[FAIL]${reset} Node.js Runtime: ${nodeVer} (Requires Node.js 18 or newer)`);
    allOk = false;
  }

  // 2. Operation Mode & Active Model Profile
  console.log(
    ` ${green}[OK]${reset} Operation Mode: ${bold}${cfg.mode.toUpperCase()}${reset}${
      cfg.mode === 'hybrid' ? ` (Paired IDE: ${cfg.primaryIde})` : ' (100% Local Standalone)'
    }`
  );

  // 3. Hardware Compatibility Traffic Light
  const safety = plan.safety;
  if (safety.level === 'green') {
    console.log(` ${green}[OK]${reset} Hardware Safety: ${green}${safety.badge}${reset}`);
  } else if (safety.level === 'yellow') {
    console.log(` ${yellow}[OK]${reset} Hardware Safety: ${yellow}${safety.badge}${reset}`);
    console.log(`      ${safety.reason}`);
  } else {
    console.log(` ${red}[BLOCK]${reset} Hardware Safety: ${red}${safety.badge}${reset}`);
    console.log(`         ${safety.reason}`);
    if (!cfg.model.forcedOverride) allOk = false;
  }

  // 4. Google Chrome / Chromium
  const chromePath = findChromePath();
  if (chromePath) {
    console.log(` ${green}[OK]${reset} Browser Binary: Found at "${chromePath}"`);
  } else {
    console.log(` ${yellow}[WARNING]${reset} Browser Binary: Chrome/Chromium not detected in standard paths.`);
    console.log(`           Install Google Chrome or Chromium for live foreground browser automation.`);
    if (cfg.mode === 'hybrid') allOk = false;
  }

  // 5. llama.cpp Engine Binary
  const llamaBin = resolveLlamaBinary();
  if (llamaBin) {
    console.log(` ${green}[OK]${reset} llama.cpp Engine: Ready at "${llamaBin}" (${hw.profile.backend.toUpperCase()})`);
  } else {
    console.log(` ${yellow}[WARNING]${reset} llama.cpp Engine: Executable not installed yet.`);
    console.log(`           Run: ${bold}npm run setup:engine${reset} (or ${bold}npm start${reset} -> ${bold}/setup${reset})`);
    allOk = false;
  }

  // 6. Vision Model Weights
  const hasRequiredWeights =
    resolved.modelExists && (!resolved.isOfficial || resolved.mmprojExists);
  if (hasRequiredWeights) {
    console.log(` ${green}[OK]${reset} Vision Weights: "${resolved.name}" ready on disk`);
  } else {
    console.log(` ${yellow}[WARNING]${reset} Vision Weights: Missing "${resolved.name}" files.`);
    console.log(`           Run: ${bold}npm run download:models${reset} (or ${bold}npm start${reset} -> ${bold}/model${reset})`);
    allOk = false;
  }

  // 7. Chrome DevTools MCP Configuration & Foreground Flags
  const codex = cfg.primaryIde === 'codex';
  const mcpPath = path.join(PROJECT_ROOT, codex ? '.codex/config.toml' : 'mcp_config.json');
  const dotMcpPath = path.join(PROJECT_ROOT, '.mcp.json');
  const hasMcp = fs.existsSync(mcpPath) || (!codex && fs.existsSync(dotMcpPath));
  if (hasMcp) {
    const rawMcp = fs.readFileSync(fs.existsSync(mcpPath) ? mcpPath : dotMcpPath, 'utf8');
    const server = codex
      ? rawMcp.split(/^\s*\[mcp_servers\.chrome-devtools\]/m)[1]?.split(/^\s*\[/m)[0] || ''
      : rawMcp;
    const isForeground = server.includes('--start-maximized') && server.includes('--headless=false') && !server.includes('--headless=true');
    if (isForeground) {
      console.log(` ${green}[OK]${reset} DevTools MCP: Configured for visible maximized foreground execution`);
    } else {
      console.log(` ${yellow}[WARNING]${reset} DevTools MCP: Missing foreground visibility flags.`);
      console.log(`           Run: ${bold}npm run setup:mcp${reset}`);
      allOk = false;
    }
  } else {
    console.log(` ${yellow}[WARNING]${reset} DevTools MCP: Missing ${mcpPath}.`);
    console.log(`           Run: ${bold}npm run setup:mcp${reset}`);
    allOk = false;
  }

  // 8. Skill discovery
  const globalSkillPath = path.join(codex ? PROJECT_ROOT : os.homedir(), '.agents', 'skills', 'web-vision', 'SKILL.md');
  if (fs.existsSync(globalSkillPath)) {
    console.log(` ${green}[OK]${reset} Agent Skill: Synced at "${globalSkillPath}"`);
  } else {
    console.log(` ${yellow}[INFO]${reset} Agent Skill: Not synced yet (Run: ${bold}npm run setup:mcp${reset})`);
  }

  // 9. Active Local Vision Server
  const serverCheck = await checkLocalServer(cfg.server.host, cfg.server.port);
  if (serverCheck.running) {
    console.log(
      ` ${green}[OK]${reset} Local Vision Server: Active at http://${cfg.server.host}:${cfg.server.port}`
    );
  } else {
    console.log(
      ` ${yellow}[INFO]${reset} Local Vision Server: Offline on http://${cfg.server.host}:${cfg.server.port} (Start via ${bold}npm start${reset} -> ${bold}/start${reset})`
    );
  }

  console.log(`\n${cyan}----------------------------------------------------------------------------${reset}`);
  if (allOk) {
    console.log(`${green}${bold}All prerequisites verified! Launch the panel with "npm start" or server with "npm run start:auto".${reset}`);
  } else {
    console.log(`${yellow}${bold}Action needed: Run "npm start" (guided wizard) or "npm run setup:all" to complete setup.${reset}`);
  }
  console.log(`${cyan}============================================================================${reset}\n`);

  return { allOk, config: cfg, hardware: hw, safety };
}

if (require.main === module) {
  runDiagnostics();
}

module.exports = { runDiagnostics, findChromePath, checkLocalServer, checkVisionServer };
