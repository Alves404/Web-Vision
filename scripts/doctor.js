/**
 * Web-Vision Environment Doctor & Pre-flight Diagnostics Tool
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
${cyan}${bold}  WEB-VISION: DIAGNÓSTICO DO SISTEMA & PRE-FLIGHT CHECK (Antigravity IDE)${reset}
${cyan}${bold}============================================================================${reset}
`);

  let allOk = true;

  // 1. Node.js Version
  const nodeVer = process.version;
  const major = parseInt(nodeVer.replace(/^v/, '').split('.')[0], 10);
  if (major >= 18) {
    console.log(` ${green}[OK]${reset} Node.js: ${nodeVer} (Suportado)`);
  } else {
    console.log(` ${red}[FALHA]${reset} Node.js: ${nodeVer} (Requer Node.js 18 ou superior)`);
    allOk = false;
  }

  // 2. Google Chrome Installation
  const chromePath = findChromePath();
  if (chromePath) {
    console.log(` ${green}[OK]${reset} Google Chrome: Encontrado em "${chromePath}"`);
  } else {
    console.log(` ${yellow}[AVISO]${reset} Google Chrome: Não localizado no caminho padrão.`);
    console.log(`         Instale o Chrome em https://google.com/chrome para usar o DevTools MCP.`);
    allOk = false;
  }

  // 3. Engine Binaries
  const isWin = os.platform() === 'win32';
  const engineExe = path.join(PROJECT_ROOT, 'engine', isWin ? 'llama-server.exe' : 'llama-server');
  if (fs.existsSync(engineExe)) {
    console.log(` ${green}[OK]${reset} Motor llama.cpp: ${isWin ? 'llama-server.exe' : 'llama-server'} pronto em engine/`);
  } else {
    console.log(` ${yellow}[AVISO]${reset} Motor llama.cpp: Binário não encontrado em engine/.`);
    console.log(`         Execute: ${bold}npm run setup:engine${reset} para baixar automaticamente.`);
    allOk = false;
  }

  // 4. Moondream Model Weights
  const modelFile1 = path.join(PROJECT_ROOT, 'models', 'moondream2-q4_k.gguf');
  const modelFile2 = path.join(PROJECT_ROOT, 'models', 'moondream2-text-model-f16.gguf');
  const mmprojFile = path.join(PROJECT_ROOT, 'models', 'moondream2-mmproj-f16.gguf');

  const hasTextModel = fs.existsSync(modelFile1) || fs.existsSync(modelFile2);
  const hasVisionProjector = fs.existsSync(mmprojFile);

  if (hasTextModel && hasVisionProjector) {
    console.log(` ${green}[OK]${reset} Modelos Moondream 2: Pesos visuais encontrados em models/`);
  } else {
    console.log(` ${yellow}[AVISO]${reset} Modelos Moondream 2: Faltando arquivos em models/.`);
    console.log(`         Execute: ${bold}npm run download:models${reset} para baixar.`);
    allOk = false;
  }

  // 5. Moondream Local Server Status (Port 5001)
  const serverCheck = await checkMoondreamServer(5001);
  if (serverCheck.running) {
    console.log(` ${green}[OK]${reset} Servidor Moondream Local: Ativo e respondendo em http://127.0.0.1:5001`);
  } else {
    console.log(` ${yellow}[INFO]${reset} Servidor Moondream Local: Não detectado na porta 5001.`);
    console.log(`        Para ligar o servidor visual, execute: ${bold}npm run start:auto${reset} (ou scripts\\start-auto.bat)`);
  }

  console.log(`\n${cyan}----------------------------------------------------------------------------${reset}`);
  if (allOk) {
    console.log(`${green}${bold}Pronto! Seu ambiente tem todos os pré-requisitos para execução ao vivo no Antigravity IDE.${reset}`);
  } else {
    console.log(`${yellow}${bold}Dica: Rode "npm run setup:all" para baixar o engine e os modelos automaticamente.${reset}`);
  }
  console.log(`${cyan}============================================================================${reset}\n`);
}

if (require.main === module) {
  runDiagnostics();
}

module.exports = { runDiagnostics, findChromePath, checkMoondreamServer };
