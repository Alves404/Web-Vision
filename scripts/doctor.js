/**
 * Web-Vision Environment Doctor & Pre-Flight Diagnostics Tool
 *
 * Verifies that all prerequisites for live browser automation and local visual
 * inference are properly configured before starting QA tasks or questionnaires.
 *
 * Usage:
 *   node scripts/doctor.js
 *   npm run doctor
 */

'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawnSync } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');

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
    const macPath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    if (fs.existsSync(macPath)) return macPath;
  } else {
    for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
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

function checkMoondreamServer(port = 5001) {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: '127.0.0.1',
        port: port,
        path: '/v1/models',
        timeout: 1500
      },
      (res) => {
        resolve({ running: res.statusCode === 200 || res.statusCode === 404, status: res.statusCode });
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
  console.log(`
${cyan}${bold}============================================================================${reset}
${cyan}${bold}  WEB-VISION: ENVIRONMENT DIAGNOSTICS & PRE-FLIGHT CHECK (Antigravity IDE)${reset}
${cyan}${bold}============================================================================${reset}
`);

  let allOk = true;

  // 1. Node.js Version
  const nodeVer = process.version;
  const major = parseInt(nodeVer.replace(/^v/, '').split('.')[0], 10);
  if (major >= 18) {
    console.log(` ${green}[OK]${reset} Node.js: ${nodeVer} (Supported)`);
  } else {
    console.log(` ${red}[FAIL]${reset} Node.js: ${nodeVer} (Requires Node.js 18 or newer)`);
    allOk = false;
  }

  // 2. Google Chrome Installation
  const chromePath = findChromePath();
  if (chromePath) {
    console.log(` ${green}[OK]${reset} Google Chrome: Found at "${chromePath}"`);
  } else {
    console.log(` ${yellow}[WARNING]${reset} Google Chrome: Not found in default paths.`);
    console.log(`           Install Google Chrome from https://google.com/chrome for DevTools MCP.`);
    allOk = false;
  }

  // 3. Engine Binaries
  const isWin = os.platform() === 'win32';
  const engineExe = path.join(PROJECT_ROOT, 'engine', isWin ? 'llama-server.exe' : 'llama-server');
  if (fs.existsSync(engineExe)) {
    console.log(` ${green}[OK]${reset} llama.cpp Engine: ${isWin ? 'llama-server.exe' : 'llama-server'} ready in engine/`);
  } else {
    console.log(` ${yellow}[WARNING]${reset} llama.cpp Engine: Executable not found in engine/.`);
    console.log(`           Run: ${bold}npm run setup:engine${reset} to install automatically.`);
    allOk = false;
  }

  // 4. Moondream Model Weights
  const modelFile1 = path.join(PROJECT_ROOT, 'models', 'moondream2-q4_k.gguf');
  const modelFile2 = path.join(PROJECT_ROOT, 'models', 'moondream2-text-model-f16.gguf');
  const mmprojFile = path.join(PROJECT_ROOT, 'models', 'moondream2-mmproj-f16.gguf');

  const hasTextModel = fs.existsSync(modelFile1) || fs.existsSync(modelFile2);
  const hasVisionProjector = fs.existsSync(mmprojFile);

  if (hasTextModel && hasVisionProjector) {
    console.log(` ${green}[OK]${reset} Moondream 2 Models: Vision model weights found in models/`);
  } else {
    console.log(` ${yellow}[WARNING]${reset} Moondream 2 Models: Missing weights in models/.`);
    console.log(`           Run: ${bold}npm run download:models${reset} to download.`);
    allOk = false;
  }

  // 5. Chrome DevTools MCP Configuration & Foreground Flags
  const mcpPath = path.join(PROJECT_ROOT, 'mcp_config.json');
  const dotMcpPath = path.join(PROJECT_ROOT, '.mcp.json');
  const hasMcp = fs.existsSync(mcpPath) || fs.existsSync(dotMcpPath);
  if (hasMcp) {
    const rawMcp = fs.readFileSync(fs.existsSync(mcpPath) ? mcpPath : dotMcpPath, 'utf8');
    const isForegroundConfigured = rawMcp.includes('--start-maximized') && rawMcp.includes('--headless=false');
    if (isForegroundConfigured) {
      console.log(` ${green}[OK]${reset} DevTools MCP Config: Configured with visible maximized foreground mode`);
    } else {
      console.log(` ${yellow}[WARNING]${reset} DevTools MCP Config: Missing foreground maximized flags.`);
      console.log(`           Run: ${bold}npm run setup:mcp${reset} to enable visible maximized window mode.`);
      allOk = false;
    }
  } else {
    console.log(` ${yellow}[WARNING]${reset} DevTools MCP Config: Missing in repository root.`);
    console.log(`           Run: ${bold}npm run setup:mcp${reset} to configure automatically.`);
    allOk = false;
  }

  // 6. Global Skill Sync Check
  const globalSkillPath = path.join(os.homedir(), '.agents', 'skills', 'web-vision', 'SKILL.md');
  if (fs.existsSync(globalSkillPath)) {
    console.log(` ${green}[OK]${reset} Antigravity Skill: Synced globally at "${globalSkillPath}"`);
  } else {
    console.log(` ${yellow}[INFO]${reset} Antigravity Skill: Global skill not yet synced (Run: ${bold}npm run setup:mcp${reset})`);
  }

  // 7. Moondream Local Server Status (Port 5001)
  const serverCheck = await checkMoondreamServer(5001);
  if (serverCheck.running) {
    console.log(` ${green}[OK]${reset} Local Moondream Server: Active and listening at http://127.0.0.1:5001`);
  } else {
    console.log(` ${yellow}[INFO]${reset} Local Moondream Server: Not currently listening on port 5001.`);
    console.log(`        Start the visual server with: ${bold}npm run start:auto${reset} (or scripts\\start-auto.bat)`);
  }

  console.log(`\n${cyan}----------------------------------------------------------------------------${reset}`);
  if (allOk) {
    console.log(`${green}${bold}Ready! Your environment meets all prerequisites for live execution in Antigravity IDE.${reset}`);
  } else {
    console.log(`${yellow}${bold}Recommendation: Run "npm run setup:all" to configure MCP, engine, and models automatically.${reset}`);
  }
  console.log(`${cyan}============================================================================${reset}\n`);
}

if (require.main === module) {
  runDiagnostics();
}

module.exports = { runDiagnostics, findChromePath, checkMoondreamServer };
