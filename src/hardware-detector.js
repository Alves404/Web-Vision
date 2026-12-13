/**
 * Hardware Detection & Dynamic Adaptation Engine for Web-Vision
 *
 * Automatically inspects the host workstation (CPU, RAM, GPU vendor, and VRAM)
 * across Linux, Windows, and macOS, calculates optimal llama-server inference
 * parameters, and enforces the Hardware Safety Traffic Light before launching
 * local vision models so host usability is never compromised.
 *
 * Zero external npm dependencies.
 *
 * Usage:
 *   node src/hardware-detector.js            # Prints human-readable hardware profile report
 *   node src/hardware-detector.js --json     # Prints JSON configuration payload
 *   node src/hardware-detector.js --save     # Saves profile to config/hardware-profile.json
 *   node src/hardware-detector.js --launch   # Verifies hardware safety and launches llama-server
 *   node src/hardware-detector.js --dry-run  # Prints generated command without starting
 *   node src/hardware-detector.js --force    # Overrides RED hardware safety block on --launch
 */

'use strict';

const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawnSync, spawn } = require('child_process');

const {
  PROJECT_ROOT,
  CONFIG_DIR,
  OFFICIAL_MODEL,
  loadConfig,
  resolveModelPaths
} = require('./config-store');
const { assessModelCompatibility, formatBytes } = require('./model-manager');

const PROFILE_PATH = path.join(CONFIG_DIR, 'hardware-profile.json');

const VIRTUAL_DISPLAY_REGEX =
  /miracast|virtual|rdp|citrix|remote|virtio|qxl|bochs|cirrus|vmware|vbox|hyper-v|microsoft basic|aspeed|matrox g200/i;

/**
 * Reads accurate VRAM on Linux via /sys/class/drm/card<N>/device/mem_info_vram_total
 * and PCI vendor IDs without requiring proprietary SDKs.
 */
function detectLinuxSysfsGpus() {
  const drmRoot = '/sys/class/drm';
  if (!fs.existsSync(drmRoot)) return [];

  const found = [];
  let entries = [];
  try {
    entries = fs.readdirSync(drmRoot);
  } catch (e) {
    return [];
  }

  for (const entry of entries) {
    if (!/^card\d+$/.test(entry)) continue;
    const devDir = path.join(drmRoot, entry, 'device');
    const vendorPath = path.join(devDir, 'vendor');
    if (!fs.existsSync(vendorPath)) continue;

    try {
      const vendorHex = fs.readFileSync(vendorPath, 'utf8').trim().toLowerCase();
      // Skip QEMU/VirtIO/RedHat/Bochs/VMware/Microsoft virtual display PCI IDs
      if (['0x1af4', '0x1b36', '0x1234', '0x1013', '0x15ad', '0x1414'].includes(vendorHex)) {
        continue;
      }

      let vendor = 'Generic';
      if (vendorHex === '0x10de') vendor = 'NVIDIA';
      else if (vendorHex === '0x1002') vendor = 'AMD';
      else if (vendorHex === '0x8086') vendor = 'Intel';
      else continue;

      let vramBytes = 0;
      const vramFile = path.join(devDir, 'mem_info_vram_total');
      if (fs.existsSync(vramFile)) {
        vramBytes = parseInt(fs.readFileSync(vramFile, 'utf8').trim(), 10) || 0;
      }

      let label = `${vendor} Graphics (${entry})`;
      const ueventFile = path.join(devDir, 'uevent');
      if (fs.existsSync(ueventFile)) {
        const uevent = fs.readFileSync(ueventFile, 'utf8');
        const pciSlotMatch = uevent.match(/PCI_SLOT_NAME=([^\s]+)/);
        if (pciSlotMatch && pciSlotMatch[1]) {
          try {
            const lspciSingle = spawnSync('lspci', ['-s', pciSlotMatch[1]], {
              encoding: 'utf8',
              timeout: 2000
            });
            if (!lspciSingle.error && lspciSingle.stdout) {
              const cleaned = lspciSingle.stdout.trim().replace(/^[^:]+:\s*/, '').trim();
              if (cleaned) label = cleaned;
            }
          } catch (e) {}
        }
      }

      if (VIRTUAL_DISPLAY_REGEX.test(label)) continue;

      const vramMb = vramBytes > 0 ? Math.round(vramBytes / (1024 * 1024)) : 0;
      found.push({
        vendor,
        name: label,
        vramMb,
        vramGb: vramMb > 0 ? Number((vramMb / 1024).toFixed(1)) : 0,
        driver: 'Linux DRM/KMS',
        source: 'linux-sysfs'
      });
    } catch (e) {}
  }

  return found;
}

/**
 * Detects GPUs across Windows, Linux, and macOS.
 */
function detectGpuInfo() {
  const platform = os.platform();
  const gpus = [];

  // 1. Try nvidia-smi (NVIDIA on Linux and Windows)
  try {
    const smiRes = spawnSync(
      'nvidia-smi',
      ['--query-gpu=name,memory.total,driver_version', '--format=csv,noheader,nounits'],
      { encoding: 'utf8', timeout: 3000 }
    );

    if (!smiRes.error && smiRes.status === 0 && smiRes.stdout) {
      const lines = smiRes.stdout.trim().split('\n');
      for (const line of lines) {
        const parts = line.split(',').map((s) => s.trim());
        if (parts.length >= 2 && parts[0]) {
          const vramMb = parseInt(parts[1], 10) || 0;
          gpus.push({
            vendor: 'NVIDIA',
            name: parts[0],
            vramMb,
            vramGb: Number((vramMb / 1024).toFixed(1)),
            driver: parts[2] || 'Unknown',
            source: 'nvidia-smi'
          });
        }
      }
    }
  } catch (e) {}

  // 2. Windows WMI/CIM + 64-bit Registry qwMemorySize fallback (>4 GB VRAM support)
  if (platform === 'win32') {
    try {
      const psCommand = [
        '$regVram = @{};',
        'Get-ItemProperty "HKLM:\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*" -ErrorAction SilentlyContinue | ForEach-Object {',
        '  $desc = $_."DriverDesc"; $qw = $_."HardwareInformation.qwMemorySize";',
        '  if ($desc -and $qw) { $regVram[$desc] = [int64]$qw }',
        '};',
        'Get-CimInstance Win32_VideoController | ForEach-Object {',
        '  $ram = [int64]$_.AdapterRAM;',
        '  if ($regVram.ContainsKey($_.Name) -and $regVram[$_.Name] -gt $ram) { $ram = $regVram[$_.Name] }',
        '  [PSCustomObject]@{ Name = $_.Name; AdapterRAM = $ram; DriverVersion = $_.DriverVersion }',
        '} | ConvertTo-Json'
      ].join(' ');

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
          if (VIRTUAL_DISPLAY_REGEX.test(name)) continue;

          let vendor = 'Generic';
          if (/nvidia|geforce|quadro|rtx|gtx/i.test(name)) vendor = 'NVIDIA';
          else if (/amd|radeon/i.test(name)) vendor = 'AMD';
          else if (/intel|arc|iris|uhd|hd graphics/i.test(name)) vendor = 'Intel';

          let bytes = Number(ctrl.AdapterRAM) || 0;
          if (bytes < 0) bytes = 4294967296 + bytes;

          const vramMb = Math.round(bytes / (1024 * 1024));
          const vramGb = Number((bytes / (1024 ** 3)).toFixed(1));

          const already = gpus.find((g) => g.name.toLowerCase() === name.toLowerCase());
          if (!already) {
            gpus.push({
              vendor,
              name,
              vramMb: vramMb > 0 ? vramMb : 0,
              vramGb: vramGb > 0 ? vramGb : 0,
              driver: ctrl.DriverVersion || 'Unknown',
              source: 'win32-cim-registry'
            });
          }
        }
      }
    } catch (e) {}
  }

  // 3. Linux ROCm / sysfs DRM / lspci detection
  if (platform === 'linux') {
    if (gpus.length === 0) {
      const sysfsGpus = detectLinuxSysfsGpus();
      for (const sg of sysfsGpus) {
        gpus.push(sg);
      }
    }

    if (gpus.length === 0) {
      try {
        const lspciRes = spawnSync('lspci', { encoding: 'utf8', timeout: 3000 });
        if (!lspciRes.error && lspciRes.stdout) {
          const lines = lspciRes.stdout.split('\n');
          for (const line of lines) {
            if (!/vga|3d|display/i.test(line)) continue;
            const cleanName = line.replace(/^[^:]+:\s*/, '').trim();
            if (VIRTUAL_DISPLAY_REGEX.test(cleanName)) continue;

            let vendor = 'Generic';
            if (/nvidia/i.test(cleanName)) vendor = 'NVIDIA';
            else if (/amd|radeon|ati/i.test(cleanName)) vendor = 'AMD';
            else if (/intel/i.test(cleanName)) vendor = 'Intel';
            else continue;

            const isIntegrated = /uhd|iris|hd graphics|vega.*graphics/i.test(cleanName);
            const fallbackVramMb = isIntegrated ? 1536 : 2048;

            gpus.push({
              vendor,
              name: cleanName,
              vramMb: fallbackVramMb,
              vramGb: Number((fallbackVramMb / 1024).toFixed(1)),
              driver: 'Linux Kernel DRM',
              source: 'lspci'
            });
          }
        }
      } catch (e) {}
    }
  }

  // 4. macOS Apple Silicon Unified Memory / AMD Metal detection
  if (platform === 'darwin') {
    try {
      const totalRamMb = Math.round(os.totalmem() / (1024 * 1024));
      const spRes = spawnSync('system_profiler', ['SPDisplaysDataType', '-json'], {
        encoding: 'utf8',
        timeout: 5000
      });
      if (!spRes.error && spRes.stdout) {
        const spData = JSON.parse(spRes.stdout);
        const displays = spData.SPDisplaysDataType || [];
        for (const d of displays) {
          const name = d.sppci_model || d._name || 'Apple GPU';
          const isApple = /apple|m[1-9]/i.test(name) || /apple/i.test(os.cpus()[0]?.model || '');
          const unifiedVramMb = isApple ? Math.round(totalRamMb * 0.65) : 4096;
          gpus.push({
            vendor: isApple ? 'Apple' : /amd|radeon/i.test(name) ? 'AMD' : 'Intel',
            name,
            vramMb: unifiedVramMb,
            vramGb: Number((unifiedVramMb / 1024).toFixed(1)),
            driver: 'Metal',
            source: 'system_profiler'
          });
        }
      }
    } catch (e) {}
  }

  return gpus;
}

/**
 * Selects the primary GPU (prioritizing dedicated GPUs with higher VRAM).
 */
function pickPrimaryGpu(gpus) {
  if (!gpus || gpus.length === 0) return null;

  const sorted = [...gpus].sort((a, b) => {
    const vendorRank = (v) =>
      v === 'NVIDIA' ? 3 : v === 'AMD' ? 2 : v === 'Apple' ? 2 : v === 'Intel' ? 1 : 0;
    const diffVendor = vendorRank(b.vendor) - vendorRank(a.vendor);
    if (diffVendor !== 0) return diffVendor;
    return (b.vramMb || 0) - (a.vramMb || 0);
  });

  return sorted[0];
}

/**
 * Evaluates hardware profile and assigns adaptive configuration tier.
 * Accepts optional systemOverride for deterministic testing & benchmarking.
 */
function evaluateHardwareProfile(manualBackend = null, systemOverride = null) {
  const platform = systemOverride?.platform || os.platform();
  const arch = systemOverride?.arch || os.arch();
  const cpus = os.cpus();
  const logicalCores = systemOverride?.logicalCores || cpus.length || 4;
  const cpuModel = systemOverride?.cpuModel || (cpus[0] ? cpus[0].model.trim() : 'Generic CPU');

  const totalRamGb =
    systemOverride?.totalRamGb !== undefined
      ? Number(systemOverride.totalRamGb)
      : Number((os.totalmem() / (1024 ** 3)).toFixed(1));
  const freeRamGb =
    systemOverride?.freeRamGb !== undefined
      ? Number(systemOverride.freeRamGb)
      : Number((os.freemem() / (1024 ** 3)).toFixed(1));

  const gpus = systemOverride?.gpus !== undefined ? systemOverride.gpus : detectGpuInfo();
  const primaryGpu = pickPrimaryGpu(gpus);

  let backend = 'cpu';
  let tier = 4;
  let tierName = 'Tier 4: CPU Multi-Threading / Low-Footprint Mode';
  let gpuLayers = 0;
  let ctxSize = 1536;
  let batchSize = 256;
  let safeThreads = Math.max(1, logicalCores > 4 ? logicalCores - 2 : logicalCores > 1 ? logicalCores - 1 : 1);
  const recommendedModel = `${OFFICIAL_MODEL.textFilename} + ${OFFICIAL_MODEL.mmprojFilename}`;
  let warningMessage = null;

  if (manualBackend && ['vulkan', 'cuda', 'cpu', 'metal'].includes(manualBackend.toLowerCase())) {
    backend = manualBackend.toLowerCase();
  } else if (primaryGpu) {
    if (primaryGpu.vendor === 'NVIDIA') {
      backend = 'cuda';
    } else if (platform === 'darwin' && primaryGpu.vendor === 'Apple') {
      backend = 'metal';
    } else if (['AMD', 'Intel'].includes(primaryGpu.vendor)) {
      backend = 'vulkan';
    }
  }

  const vramMb = primaryGpu ? primaryGpu.vramMb || 0 : 0;
  const isIntegratedGpu =
    primaryGpu &&
    (/intel|uhd|iris|hd graphics|vega.*graphics|radeon\(tm\) graphics/i.test(primaryGpu.name) &&
      vramMb < 2500);

  if (backend === 'cpu') {
    tier = 4;
    tierName = 'Tier 4: CPU Multi-Threading (Zero-VRAM Safe Mode)';
    gpuLayers = 0;
    ctxSize = 1536;
    batchSize = 256;
    safeThreads = Math.max(1, logicalCores > 4 ? logicalCores - 2 : logicalCores > 1 ? logicalCores - 1 : 1);
    if (totalRamGb < 8) {
      warningMessage =
        'System RAM is under 8 GB. Context size capped at 1024 tokens to protect OS and browser responsiveness.';
      ctxSize = 1024;
    }
  } else if (isIntegratedGpu || vramMb < 3000 || (totalRamGb <= 8 && vramMb < 3500)) {
    tier = 1;
    tierName = 'Tier 1: Entry / Integrated GPU (Adaptive Low-VRAM)';
    gpuLayers = vramMb >= 1500 ? 15 : 10;
    ctxSize = 1536;
    batchSize = 256;
    safeThreads = Math.max(1, Math.min(4, Math.floor(logicalCores * 0.6)));
    warningMessage =
      'Low VRAM or integrated GPU detected. Partial layer offload enabled to prevent GPU OOM or display driver resets.';
  } else if (vramMb >= 7500 || (platform === 'darwin' && totalRamGb >= 16)) {
    tier = 3;
    tierName = 'Tier 3: Pro / Workstation GPU (High Throughput)';
    gpuLayers = 99;
    ctxSize = 4096;
    batchSize = 1024;
    safeThreads = Math.max(4, Math.min(12, logicalCores - 2));
  } else {
    tier = 2;
    tierName = 'Tier 2: Mainstream / Mid-Range GPU (Full Offload)';
    gpuLayers = 99;
    ctxSize = 2048;
    batchSize = 512;
    safeThreads = Math.max(2, Math.min(6, logicalCores > 4 ? logicalCores - 2 : 2));
  }

  return {
    timestamp: new Date().toISOString(),
    system: {
      platform,
      arch,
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
 * Generates llama-server command-line arguments honoring config/web-vision.json
 * and applying Hardware Safety Traffic Light adjustments automatically.
 */
function buildLlamaArgs(profileData, options = {}) {
  const cfg = options.config || loadConfig();
  const resolved = resolveModelPaths(cfg);
  const p = profileData.profile;

  const host = options.host || cfg.server.host || '127.0.0.1';
  const port = options.port || cfg.server.port || 5001;

  const modelFile = options.modelFile || resolved.modelFile;
  const mmprojFile = options.mmprojFile !== undefined ? options.mmprojFile : resolved.mmprojFile;
  const chatTemplate =
    options.chatTemplate !== undefined ? options.chatTemplate : resolved.chatTemplateFile;

  let modelBytes = OFFICIAL_MODEL.approxTextBytes;
  let mmprojBytes = mmprojFile ? OFFICIAL_MODEL.approxMmprojBytes : 0;

  if (modelFile && fs.existsSync(modelFile)) {
    try {
      modelBytes = fs.statSync(modelFile).size;
    } catch (e) {}
  }
  if (mmprojFile && fs.existsSync(mmprojFile)) {
    try {
      mmprojBytes = fs.statSync(mmprojFile).size;
    } catch (e) {}
  } else if (!resolved.isOfficial) {
    mmprojBytes = 0;
  }

  const safety = assessModelCompatibility(modelBytes, mmprojBytes, profileData);
  const tuned = safety.adjustedParams || p;

  const gpuLayers = options.gpuLayers !== undefined ? options.gpuLayers : tuned.gpuLayers;
  const ctxSize = options.ctxSize || tuned.ctxSize;
  const batchSize = options.batchSize || tuned.batchSize;
  const threads = options.threads || tuned.threads;

  const args = ['--model', modelFile];

  if (mmprojFile && (resolved.isOfficial || fs.existsSync(mmprojFile))) {
    args.push('--mmproj', mmprojFile);
  }

  args.push(
    '--gpu-layers',
    String(gpuLayers),
    '--ctx-size',
    String(ctxSize),
    '--batch-size',
    String(batchSize),
    '--threads',
    String(threads)
  );

  if (chatTemplate && fs.existsSync(chatTemplate)) {
    args.push('--jinja', '--chat-template-file', chatTemplate);
  }

  args.push('--host', host, '--port', String(port));

  return {
    args,
    host,
    port,
    modelFile,
    mmprojFile,
    chatTemplate,
    safety,
    resolved
  };
}

/**
 * Finds available llama-server binary in engine/ or system PATH.
 */
function resolveLlamaBinary() {
  const isWin = os.platform() === 'win32';
  const binName = isWin ? 'llama-server.exe' : 'llama-server';
  const localBin = path.join(PROJECT_ROOT, 'engine', binName);

  if (fs.existsSync(localBin)) {
    return localBin;
  }

  // Also check nested build/bin folder if extracted from an archive with subdirectories
  const nestedBin = path.join(PROJECT_ROOT, 'engine', 'build', 'bin', binName);
  if (fs.existsSync(nestedBin)) {
    return nestedBin;
  }

  const whichCmd = isWin ? 'where.exe' : 'which';
  try {
    const res = spawnSync(whichCmd, [binName], { encoding: 'utf8' });
    if (!res.error && res.status === 0 && res.stdout) {
      const first = res.stdout.trim().split('\n')[0].trim();
      if (first && fs.existsSync(first)) {
        return first;
      }
    }
  } catch (e) {}

  return null;
}

/**
 * Saves profile to config/hardware-profile.json.
 */
function saveProfile(profileData) {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
  fs.writeFileSync(PROFILE_PATH, JSON.stringify(profileData, null, 2) + '\n', 'utf8');
  return PROFILE_PATH;
}

/**
 * Formats a terminal report with Hardware Safety Traffic Light status.
 */
function printReport(data, llamaPlan = null) {
  const cyan = '\x1b[36m';
  const green = '\x1b[32m';
  const yellow = '\x1b[33m';
  const red = '\x1b[31m';
  const magenta = '\x1b[35m';
  const reset = '\x1b[0m';
  const bold = '\x1b[1m';

  const plan = llamaPlan || buildLlamaArgs(data);
  const safety = plan.safety;
  const badgeColor =
    safety.level === 'green' ? green : safety.level === 'yellow' ? yellow : red;

  console.log(`
${cyan}${bold}============================================================================${reset}
${cyan}${bold}  WEB-VISION v2.0 - ADAPTIVE HARDWARE & SAFETY PROFILER${reset}
${cyan}${bold}============================================================================${reset}
`);

  console.log(`${bold}System Overview:${reset}`);
  console.log(`  - OS / Arch:        ${data.system.platform} (${data.system.arch})`);
  console.log(`  - CPU Model:        ${data.system.cpuModel}`);
  console.log(
    `  - Cores / Threads:  ${data.system.logicalCores} logical threads (Safe worker budget: ${green}${data.system.safeThreads} threads${reset})`
  );
  console.log(
    `  - System RAM:       ${data.system.totalRamGb} GB total (${data.system.freeRamGb} GB currently free)`
  );

  console.log(`\n${bold}Detected Video Acceleration:${reset}`);
  if (data.gpu.detected.length === 0) {
    console.log(`  - No dedicated GPU detected (${yellow}using safe CPU multi-threading${reset})`);
  } else {
    for (const g of data.gpu.detected) {
      const isPrimary = data.gpu.primary && data.gpu.primary.name === g.name;
      console.log(
        `  - [${g.vendor}] ${g.name} (${g.vramGb > 0 ? g.vramGb + ' GB VRAM' : 'Shared Memory'}) ${
          isPrimary ? green + '[PRIMARY]' + reset : ''
        }`
      );
    }
  }

  console.log(`\n${bold}Adaptive Configuration & Safety Traffic Light:${reset}`);
  console.log(`  - Assigned Profile:     ${magenta}${bold}${data.profile.tierName}${reset}`);
  console.log(`  - Acceleration Backend: ${green}${data.profile.backend.toUpperCase()}${reset}`);
  console.log(`  - Active Vision Model:  ${bold}${plan.resolved.name}${reset}`);
  console.log(`  - Hardware Verdict:     ${badgeColor}${bold}${safety.badge}${reset}`);
  console.log(`  - Estimated Footprint:  ~${safety.estimatedRuntimeGb} GB active (Safe budget: ${safety.safeBudgetGb} GB)`);
  console.log(`  - GPU Layers Offload:   ${green}${safety.adjustedParams.gpuLayers}${reset}`);
  console.log(`  - Context Window Size:  ${green}${safety.adjustedParams.ctxSize}${reset} tokens`);
  console.log(`  - CPU Worker Threads:   ${green}${safety.adjustedParams.threads}${reset} threads (preserves OS fluidity)`);
  console.log(`  - Official Reference:   ${green}${data.profile.recommendedModel}${reset}`);

  if (data.profile.warning) {
    console.log(`\n${yellow}[ADVISORY] ${data.profile.warning}${reset}`);
  }
  if (safety.level !== 'green') {
    console.log(`${badgeColor}[SAFETY]   ${safety.reason}${reset}`);
    console.log(`           ${safety.recommendation}`);
  }

  console.log(`\n${cyan}----------------------------------------------------------------------------${reset}`);
  console.log(`Quick commands (Linux / macOS / Windows):`);
  console.log(`  1. Interactive Panel: ${bold}npm start${reset}           (agy-style CLI dashboard)`);
  console.log(`  2. Full Setup:        ${bold}npm run setup:all${reset}   (MCP + Engine + Pinned Models)`);
  console.log(`  3. Auto-Launch:       ${bold}npm run start:auto${reset}  (start local vision server)`);
  console.log(`${cyan}============================================================================${reset}\n`);
}

/**
 * Main CLI handler
 */
function main() {
  const args = process.argv.slice(2);
  let manualBackend = null;
  const forceOverride = args.includes('--force');

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--backend' && i + 1 < args.length) {
      manualBackend = args[i + 1];
      i += 1;
    }
  }

  const profileData = evaluateHardwareProfile(manualBackend);
  const llamaBin = resolveLlamaBinary();
  const llamaPlan = buildLlamaArgs(profileData);

  if (args.includes('--json')) {
    console.log(
      JSON.stringify(
        {
          ...profileData,
          activeModel: llamaPlan.resolved,
          safety: llamaPlan.safety
        },
        null,
        2
      )
    );
    return;
  }

  if (args.includes('--save')) {
    const savedPath = saveProfile(profileData);
    console.log(`Adaptive hardware profile saved to: ${savedPath}`);
  }

  if (args.includes('--dry-run')) {
    printReport(profileData, llamaPlan);
    console.log('[Dry-Run Command]');
    console.log(`${llamaBin || 'llama-server'} ${llamaPlan.args.join(' ')}\n`);
    return;
  }

  if (args.includes('--launch')) {
    printReport(profileData, llamaPlan);
    saveProfile(profileData);

    const cfg = loadConfig();
    if (llamaPlan.safety.blocked && !forceOverride && !cfg.model.forcedOverride) {
      console.error(
        `\x1b[31m[HARDWARE SAFETY BLOCK] Refusing to launch "${llamaPlan.resolved.name}" because it may freeze or crash your system.\x1b[0m`
      );
      console.error(`Reason: ${llamaPlan.safety.reason}`);
      console.error(`Recommended fix: Run "npm start" -> "/model" to switch to the pinned Moondream 2 Q4_K stack (~877 MB).`);
      console.error(`Advanced override: Pass "--force" if you intentionally want to bypass this hardware guardrail.\n`);
      process.exit(2);
    }

    if (!llamaBin) {
      console.error('\x1b[31m[ERROR] llama-server executable not found in engine/ or system PATH.\x1b[0m');
      console.error('Install the matching hardware-accelerated engine automatically with:');
      console.error('  \x1b[32mnpm run setup:engine\x1b[0m  (or launch the interactive panel: \x1b[32mnpm start\x1b[0m)\n');
      process.exit(1);
    }

    if (!llamaPlan.modelFile || !fs.existsSync(llamaPlan.modelFile)) {
      console.error(`\x1b[31m[ERROR] Model file not found at: ${llamaPlan.modelFile}\x1b[0m`);
      console.error('Download the pinned official vision stack with:');
      console.error('  \x1b[32mnpm run download:models\x1b[0m  (or configure via: \x1b[32mnpm start\x1b[0m)\n');
      process.exit(1);
    }

    if (llamaPlan.resolved.isOfficial && (!llamaPlan.mmprojFile || !fs.existsSync(llamaPlan.mmprojFile))) {
      console.error(`\x1b[31m[ERROR] Official vision projector not found at: ${llamaPlan.mmprojFile}\x1b[0m`);
      console.error('Download the pinned official vision stack with:');
      console.error('  \x1b[32mnpm run download:models\x1b[0m\n');
      process.exit(1);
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

    console.log('\x1b[32m[+] Starting local vision server with hardware-safe parameters...\x1b[0m');
    console.log(`Executable: ${llamaBin}`);
    console.log(`Endpoint:   http://${llamaPlan.host}:${llamaPlan.port}/v1/chat/completions`);
    console.log(`Parameters: ${llamaPlan.args.join(' ')}\n`);

    const child = spawn(llamaBin, llamaPlan.args, {
      stdio: 'inherit',
      cwd: PROJECT_ROOT,
      env: libEnv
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

  printReport(profileData, llamaPlan);
  saveProfile(profileData);
}

if (require.main === module) {
  main();
}

module.exports = {
  detectLinuxSysfsGpus,
  detectGpuInfo,
  pickPrimaryGpu,
  evaluateHardwareProfile,
  buildLlamaArgs,
  resolveLlamaBinary,
  saveProfile,
  formatBytes
};
