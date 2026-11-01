/**
 * Hardware Detection & Dynamic Adaptation Engine for Moondream Vision QA
 *
 * Automatically inspects the host workstation (CPU, RAM, GPU vendor, and VRAM)
 * and calculates the optimal inference parameters (backend, GPU offload layers,
 * CPU thread allocation, and context size) to prevent OOM errors, system freezes,
 * or hardware underutilization.
 *
 * Zero external npm dependencies. Compatible with Windows, Linux, and macOS.
 *
 * Usage:
 *   node src/hardware-detector.js            # Prints human-readable hardware profile report
 *   node src/hardware-detector.js --json     # Prints JSON configuration payload
 *   node src/hardware-detector.js --save     # Saves profile to config/hardware-profile.json
 *   node src/hardware-detector.js --launch   # Detects hardware and launches llama-server
 *   node src/hardware-detector.js --dry-run  # Prints the generated command without starting
 */

'use strict';

const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawnSync, spawn } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const CONFIG_DIR = path.join(PROJECT_ROOT, 'config');
const PROFILE_PATH = path.join(CONFIG_DIR, 'hardware-profile.json');

/**
 * Detects GPUs across Windows, Linux, and macOS
 */
function detectGpuInfo() {
  const platform = os.platform();
  const gpus = [];

  // 1. Try nvidia-smi first (available on NVIDIA systems on Windows and Linux)
  try {
    const smiRes = spawnSync('nvidia-smi', [
      '--query-gpu=name,memory.total,driver_version',
      '--format=csv,noheader,nounits'
    ], { encoding: 'utf8', timeout: 3000 });

    if (!smiRes.error && smiRes.status === 0 && smiRes.stdout) {
      const lines = smiRes.stdout.trim().split('\n');
      for (const line of lines) {
        const parts = line.split(',').map((s) => s.trim());
        if (parts.length >= 2) {
          const vramMb = parseInt(parts[1], 10) || 0;
          gpus.push({
            vendor: 'NVIDIA',
            name: parts[0],
            vramMb: vramMb,
            vramGb: Number((vramMb / 1024).toFixed(1)),
            driver: parts[2] || 'Unknown',
            source: 'nvidia-smi'
          });
        }
      }
    }
  } catch (e) {
    // nvidia-smi not available
  }

  // 2. Windows WMI / CIM fallback (for AMD Radeon, Intel Arc / Iris / UHD, and NVIDIA without smi)
  if (platform === 'win32') {
    try {
      const psCommand = 'Get-CimInstance Win32_VideoController | Select-Object Name, AdapterRAM, DriverVersion, VideoProcessor | ConvertTo-Json';
      const psRes = spawnSync('powershell', ['-NoProfile', '-Command', psCommand], {
        encoding: 'utf8',
        timeout: 5000
      });

      if (!psRes.error && psRes.status === 0 && psRes.stdout) {
        const parsed = JSON.parse(psRes.stdout);
        const controllers = Array.isArray(parsed) ? parsed : [parsed];

        for (const ctrl of controllers) {
          if (!ctrl || !ctrl.Name) continue;
          const name = String(ctrl.Name).trim();

          // Skip virtual or remote display adapters
          if (/miracast|virtual|rdp|citrix|remote/i.test(name)) continue;

          let vendor = 'Generic';
          if (/nvidia|geforce|quadro|rtx|gtx/i.test(name)) vendor = 'NVIDIA';
          else if (/amd|radeon/i.test(name)) vendor = 'AMD';
          else if (/intel|arc|iris|uhd|hd graphics/i.test(name)) vendor = 'Intel';

          // Convert AdapterRAM (bytes). Note: Win32_VideoController caps uint32 at ~4GB
          let bytes = Number(ctrl.AdapterRAM) || 0;
          if (bytes < 0) {
            bytes = 4294967296 + bytes; // handle signed 32-bit overflow
          }
          const vramMb = Math.round(bytes / (1024 * 1024));
          const vramGb = Number((bytes / (1024 ** 3)).toFixed(1));

          // Avoid duplicate entries if nvidia-smi already captured it
          const already = gpus.find((g) => g.name.toLowerCase() === name.toLowerCase());
          if (!already) {
            gpus.push({
              vendor,
              name,
              vramMb: vramMb > 0 ? vramMb : 0,
              vramGb: vramGb > 0 ? vramGb : 0,
              driver: ctrl.DriverVersion || 'Unknown',
              source: 'win32-cim'
            });
          }
        }
      }
    } catch (e) {
      // CIM query failed
    }
  }

  // 3. Linux lspci fallback
  if (platform === 'linux' && gpus.length === 0) {
    try {
      const lspciRes = spawnSync('lspci', { encoding: 'utf8', timeout: 3000 });
      if (!lspciRes.error && lspciRes.stdout) {
        const lines = lspciRes.stdout.split('\n');
        for (const line of lines) {
          if (/vga|3d|display/i.test(line)) {
            let vendor = 'Generic';
            if (/nvidia/i.test(line)) vendor = 'NVIDIA';
            else if (/amd|radeon|ati/i.test(line)) vendor = 'AMD';
            else if (/intel/i.test(line)) vendor = 'Intel';

            gpus.push({
              vendor,
              name: line.replace(/^[^:]+:\s*/, '').trim(),
              vramMb: 2048,
              vramGb: 2.0,
              driver: 'Linux Kernel DRM',
              source: 'lspci'
            });
          }
        }
      }
    } catch (e) {
      // lspci not found
    }
  }

  // 4. macOS Apple Silicon / AMD fallback
  if (platform === 'darwin') {
    try {
      const spRes = spawnSync('system_profiler', ['SPDisplaysDataType', '-json'], {
        encoding: 'utf8',
        timeout: 5000
      });
      if (!spRes.error && spRes.stdout) {
        const spData = JSON.parse(spRes.stdout);
        const displays = spData.SPDisplaysDataType || [];
        for (const d of displays) {
          const name = d.sppci_model || d._name || 'Apple GPU';
          const isApple = /apple/i.test(name) || /apple/i.test(os.cpus()[0]?.model || '');
          gpus.push({
            vendor: isApple ? 'Apple' : (/amd|radeon/i.test(name) ? 'AMD' : 'Intel'),
            name,
            vramMb: 4096,
            vramGb: 4.0,
            driver: 'Metal',
            source: 'system_profiler'
          });
        }
      }
    } catch (e) {
      // system_profiler failed
    }
  }

  return gpus;
}

/**
 * Selects the primary GPU (prioritizing dedicated GPUs with higher VRAM)
 */
function pickPrimaryGpu(gpus) {
  if (!gpus || gpus.length === 0) return null;

  // Prefer NVIDIA or AMD discrete GPUs with high VRAM
  const sorted = [...gpus].sort((a, b) => {
    // Discrete vendor priority
    const vendorRank = (v) => (v === 'NVIDIA' ? 3 : v === 'AMD' ? 2 : v === 'Apple' ? 2 : v === 'Intel' ? 1 : 0);
    const diffVendor = vendorRank(b.vendor) - vendorRank(a.vendor);
    if (diffVendor !== 0) return diffVendor;
    return (b.vramMb || 0) - (a.vramMb || 0);
  });

  return sorted[0];
}

/**
 * Evaluates hardware profile and assigns adaptive configuration tier
 */
function evaluateHardwareProfile(manualBackend = null) {
  const platform = os.platform();
  const cpus = os.cpus();
  const logicalCores = cpus.length || 4;
  const cpuModel = cpus[0] ? cpus[0].model.trim() : 'Generic CPU';

  const totalRamBytes = os.totalmem();
  const freeRamBytes = os.freemem();
  const totalRamGb = Number((totalRamBytes / (1024 ** 3)).toFixed(1));
  const freeRamGb = Number((freeRamBytes / (1024 ** 3)).toFixed(1));

  const gpus = detectGpuInfo();
  const primaryGpu = pickPrimaryGpu(gpus);

  let backend = 'cpu';
  let tier = 4;
  let tierName = 'Tier 4: CPU-Only / Cloud VM';
  let gpuLayers = 0;
  let ctxSize = 1536;
  let batchSize = 256;
  let safeThreads = Math.max(1, logicalCores > 4 ? logicalCores - 2 : logicalCores - 1);
  let recommendedModel = 'moondream2-q4_k.gguf';
  let warningMessage = null;

  // Determine backend and capabilities
  if (manualBackend && ['vulkan', 'cuda', 'cpu', 'metal'].includes(manualBackend.toLowerCase())) {
    backend = manualBackend.toLowerCase();
  } else if (primaryGpu) {
    if (primaryGpu.vendor === 'NVIDIA') {
      backend = 'cuda';
    } else if (platform === 'darwin' && primaryGpu.vendor === 'Apple') {
      backend = 'metal';
    } else {
      backend = 'vulkan';
    }
  }

  const vramMb = primaryGpu ? primaryGpu.vramMb || 0 : 0;
  const vramGb = primaryGpu ? primaryGpu.vramGb || 0 : 0;
  const isIntegratedGpu = primaryGpu && /intel|uhd|iris|vega.*graphics/i.test(primaryGpu.name) && vramMb < 2500;

  if (backend === 'cpu') {
    tier = 4;
    tierName = 'Tier 4: CPU Multi-Threading';
    gpuLayers = 0;
    ctxSize = 1536;
    batchSize = 256;
    safeThreads = Math.max(1, logicalCores > 4 ? logicalCores - 2 : logicalCores - 1);
    if (totalRamGb < 8) {
      warningMessage = 'System RAM is under 8 GB. Context size reduced to 1024 to prevent memory pressure.';
      ctxSize = 1024;
    }
  } else if (isIntegratedGpu || (vramMb > 0 && vramMb < 3000) || totalRamGb <= 8 && vramMb < 3500) {
    // Tier 1: Constrained / Integrated GPU (e.g. 2GB VRAM or shared iGPU)
    tier = 1;
    tierName = 'Tier 1: Entry / Integrated GPU (Adaptive Low-VRAM)';
    // Offload a conservative layer slice so we don't trigger Vulkan/CUDA OOM
    gpuLayers = vramMb >= 1500 ? 15 : 10;
    ctxSize = 1536;
    batchSize = 256;
    safeThreads = Math.max(1, Math.min(4, Math.floor(logicalCores * 0.6)));
    warningMessage = 'Low VRAM or integrated GPU detected. Partial layer offload enabled to prevent OOM crash.';
  } else if (vramMb >= 7500 || (platform === 'darwin' && totalRamGb >= 16)) {
    // Tier 3: Pro / High-End / Workstation (>= 8GB VRAM)
    tier = 3;
    tierName = 'Tier 3: Pro / Workstation GPU (High Throughput)';
    gpuLayers = 99; // Full GPU offload
    ctxSize = 4096; // Extended context window for complex visual QA
    batchSize = 1024;
    safeThreads = Math.max(4, Math.min(12, logicalCores - 2));
    recommendedModel = 'moondream2-q4_k.gguf (or moondream2-text-model-f16.gguf for maximum accuracy)';
  } else {
    // Tier 2: Mainstream / Mid-Range (3GB - 6GB VRAM, e.g. RX 550, GTX 1050Ti/1060/1650, RTX 2050/3050)
    tier = 2;
    tierName = 'Tier 2: Mainstream / Mid-Range GPU (Full Offload)';
    gpuLayers = 99; // Fits Moondream 2's ~2.1GB footprint
    ctxSize = 2048;
    batchSize = 512;
    safeThreads = Math.max(2, Math.min(6, logicalCores > 4 ? logicalCores - 2 : 2));
  }

  return {
    timestamp: new Date().toISOString(),
    system: {
      platform,
      arch: os.arch(),
      cpuModel,
      logicalCores,
      safeThreads,
      totalRamGb,
      freeRamGb
    },
    gpu: {
      detected: gpus,
      primary: primaryGpu
    },
    profile: {
      tier,
      tierName,
      backend,
      gpuLayers,
      ctxSize,
      batchSize,
      threads: safeThreads,
      recommendedModel,
      warning: warningMessage
    }
  };
}

/**
 * Generates llama-server command line arguments matching the profile
 */
function buildLlamaArgs(profileData, options = {}) {
  const p = profileData.profile;
  const port = options.port || 5001;
  const host = options.host || '127.0.0.1';

  let modelFile = path.join(PROJECT_ROOT, 'models', 'moondream2-q4_k.gguf');
  if (!fs.existsSync(modelFile)) {
    modelFile = path.join(PROJECT_ROOT, 'models', 'moondream2-text-model-f16.gguf');
  }

  const mmprojFile = path.join(PROJECT_ROOT, 'models', 'moondream2-mmproj-f16.gguf');
  const chatTemplate = path.join(PROJECT_ROOT, 'templates', 'moondream.jinja');

  const args = [
    '--model', modelFile,
    '--mmproj', mmprojFile,
    '--gpu-layers', String(options.gpuLayers !== undefined ? options.gpuLayers : p.gpuLayers),
    '--ctx-size', String(options.ctxSize || p.ctxSize),
    '--batch-size', String(options.batchSize || p.batchSize),
    '--threads', String(options.threads || p.threads),
    '--jinja',
    '--chat-template-file', chatTemplate,
    '--host', host,
    '--port', String(port)
  ];

  return {
    args,
    modelFile,
    mmprojFile,
    chatTemplate
  };
}

/**
 * Finds available llama-server binary
 */
function resolveLlamaBinary() {
  const isWin = os.platform() === 'win32';
  const binName = isWin ? 'llama-server.exe' : 'llama-server';
  const localBin = path.join(PROJECT_ROOT, 'engine', binName);

  if (fs.existsSync(localBin)) {
    return localBin;
  }

  // Check system PATH
  const whichCmd = isWin ? 'where.exe' : 'which';
  try {
    const res = spawnSync(whichCmd, [binName], { encoding: 'utf8' });
    if (!res.error && res.status === 0 && res.stdout) {
      const first = res.stdout.trim().split('\n')[0].trim();
      if (first && fs.existsSync(first)) {
        return first;
      }
    }
  } catch (e) {
    // PATH check failed
  }

  return null;
}

/**
 * Saves profile to config/hardware-profile.json
 */
function saveProfile(profileData) {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
  fs.writeFileSync(PROFILE_PATH, JSON.stringify(profileData, null, 2), 'utf8');
  return PROFILE_PATH;
}

/**
 * Formats a terminal report
 */
function printReport(data) {
  const cyan = '\x1b[36m';
  const green = '\x1b[32m';
  const yellow = '\x1b[33m';
  const magenta = '\x1b[35m';
  const reset = '\x1b[0m';
  const bold = '\x1b[1m';

  console.log(`
${cyan}${bold}============================================================================${reset}
${cyan}${bold}  MOONDREAM VISION QA - ADAPTIVE HARDWARE PROFILER${reset}
${cyan}${bold}============================================================================${reset}
`);

  console.log(`${bold}System Overview:${reset}`);
  console.log(`  - OS / Arch:        ${data.system.platform} (${data.system.arch})`);
  console.log(`  - CPU Model:        ${data.system.cpuModel}`);
  console.log(`  - Cores / Threads:  ${data.system.logicalCores} logical threads (Adaptive budget: ${green}${data.system.safeThreads} threads${reset})`);
  console.log(`  - System RAM:       ${data.system.totalRamGb} GB total (${data.system.freeRamGb} GB currently free)`);

  console.log(`\n${bold}Detected Video Acceleration:${reset}`);
  if (data.gpu.detected.length === 0) {
    console.log(`  - No discrete GPU detected (${yellow}using CPU AVX2 multi-threading${reset})`);
  } else {
    for (const g of data.gpu.detected) {
      const isPrimary = data.gpu.primary && data.gpu.primary.name === g.name;
      console.log(`  - [${g.vendor}] ${g.name} (${g.vramGb > 0 ? g.vramGb + ' GB VRAM' : 'Shared Memory'}) ${isPrimary ? green + '[PRIMARY]' + reset : ''}`);
    }
  }

  console.log(`\n${bold}Adaptive Configuration & Tuning Profile:${reset}`);
  console.log(`  - Assigned Profile: ${magenta}${bold}${data.profile.tierName}${reset}`);
  console.log(`  - Recommended Backend:  ${green}${data.profile.backend.toUpperCase()}${reset}`);
  console.log(`  - GPU Layers Offload:   ${green}${data.profile.gpuLayers}${reset} (prevents memory thrashing / OOM)`);
  console.log(`  - Context Window Size:  ${green}${data.profile.ctxSize}${reset} tokens`);
  console.log(`  - Batch Size:           ${green}${data.profile.batchSize}${reset}`);
  console.log(`  - CPU Worker Threads:   ${green}${data.profile.threads}${reset} threads (guarantees OS UI fluidity)`);
  console.log(`  - Recommended Weights:  ${green}${data.profile.recommendedModel}${reset}`);

  if (data.profile.warning) {
    console.log(`\n${yellow}[ADVISORY] ${data.profile.warning}${reset}`);
  }

  console.log(`\n${cyan}----------------------------------------------------------------------------${reset}`);
  console.log(`Start command options:`);
  console.log(`  1. Auto-launch:     ${bold}npm run start:auto${reset}  or  ${bold}scripts\\start-auto.bat${reset}`);
  console.log(`  2. Install engine:  ${bold}npm run setup:engine${reset} (auto-downloads matching backend)`);
  console.log(`  3. Save profile:    ${bold}node src/hardware-detector.js --save${reset}`);
  console.log(`${cyan}============================================================================${reset}\n`);
}

/**
 * Main CLI handler
 */
function main() {
  const args = process.argv.slice(2);
  let manualBackend = null;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--backend' && i + 1 < args.length) {
      manualBackend = args[i + 1];
      i += 1;
    }
  }

  const profileData = evaluateHardwareProfile(manualBackend);

  if (args.includes('--json')) {
    console.log(JSON.stringify(profileData, null, 2));
    return;
  }

  if (args.includes('--save')) {
    const savedPath = saveProfile(profileData);
    console.log(`Adaptive hardware profile saved to: ${savedPath}`);
  }

  const llamaBin = resolveLlamaBinary();
  const llamaArgs = buildLlamaArgs(profileData);

  if (args.includes('--dry-run')) {
    printReport(profileData);
    console.log('\n[Dry-Run Command]');
    console.log(`${llamaBin || 'llama-server'} ${llamaArgs.args.join(' ')}\n`);
    return;
  }

  if (args.includes('--launch')) {
    printReport(profileData);
    saveProfile(profileData);

    if (!llamaBin) {
      console.error('\n\x1b[31m[ERROR] llama-server executable not found in engine/ or PATH.\x1b[0m');
      console.error('Please install it automatically with:');
      console.error('  \x1b[32mpowershell -ExecutionPolicy Bypass -File scripts/setup-engine.ps1\x1b[0m');
      console.error('or run: \x1b[32mnpm run setup:engine\x1b[0m\n');
      process.exit(1);
    }

    if (!fs.existsSync(llamaArgs.modelFile)) {
      console.error(`\n\x1b[31m[ERROR] Model file not found at: ${llamaArgs.modelFile}\x1b[0m`);
      console.error('Please download models first with:');
      console.error('  \x1b[32mpowershell -ExecutionPolicy Bypass -File scripts/download-models.ps1\x1b[0m\n');
      process.exit(1);
    }

    if (!fs.existsSync(llamaArgs.mmprojFile)) {
      console.error(`\n\x1b[31m[ERROR] Vision projector not found at: ${llamaArgs.mmprojFile}\x1b[0m`);
      console.error('Please download models first with:');
      console.error('  \x1b[32mpowershell -ExecutionPolicy Bypass -File scripts/download-models.ps1\x1b[0m\n');
      process.exit(1);
    }

    console.log(`\x1b[32m[+] Starting llama-server with adaptive parameters...\x1b[0m`);
    console.log(`Executable: ${llamaBin}`);
    console.log(`Parameters: ${llamaArgs.args.join(' ')}\n`);

    const child = spawn(llamaBin, llamaArgs.args, {
      stdio: 'inherit',
      cwd: PROJECT_ROOT
    });

    child.on('error', (err) => {
      console.error(`Failed to start llama-server: ${err.message}`);
      process.exit(1);
    });

    child.on('exit', (code) => {
      process.exit(code || 0);
    });
    return;
  }

  // Default: show formatted report and save profile
  printReport(profileData);
  saveProfile(profileData);
}

if (require.main === module) {
  main();
}

module.exports = {
  detectGpuInfo,
  pickPrimaryGpu,
  evaluateHardwareProfile,
  buildLlamaArgs,
  resolveLlamaBinary,
  saveProfile
};
