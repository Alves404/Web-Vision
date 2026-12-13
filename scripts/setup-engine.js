/**
 * Cross-Platform llama.cpp Engine Installer (Linux, macOS, Windows)
 *
 * Automatically detects the host OS, CPU architecture, and GPU backend
 * (CUDA, Vulkan, Metal, or CPU), queries the official ggml-org/llama.cpp
 * GitHub Releases API, downloads the matching pre-built archive, extracts
 * llama-server and companion shared libraries into engine/, and verifies permissions.
 *
 * Usage:
 *   node scripts/setup-engine.js [--backend auto|cuda|vulkan|metal|cpu] [--force]
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const { spawnSync } = require('child_process');

const { evaluateHardwareProfile } = require('../src/hardware-detector');
const { downloadFileWithProgress } = require('../src/model-manager');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const ENGINE_DIR = path.join(PROJECT_ROOT, 'engine');
const USER_AGENT = 'Web-Vision-Engine-Installer/2.0 (+https://github.com/Alves404/Web-Vision)';

/**
 * Queries latest release JSON from ggml-org/llama.cpp.
 */
function fetchLatestLlamaRelease() {
  const apiUrl = 'https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=1';
  return new Promise((resolve, reject) => {
    const req = https.get(
      apiUrl,
      {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/vnd.github+json'
        },
        timeout: 12000
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`GitHub API HTTP ${res.statusCode}`));
          }
          try {
            const parsed = JSON.parse(body);
            if (Array.isArray(parsed) && parsed.length > 0) {
              return resolve(parsed[0]);
            }
            reject(new Error('No releases returned by GitHub API.'));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('GitHub API request timed out.')));
    req.on('error', reject);
  });
}

/**
 * Selects the optimal pre-built llama.cpp release asset for (platform, arch, backend).
 */
function selectReleaseAsset(assets, platform, arch, backend) {
  if (!Array.isArray(assets) || assets.length === 0) return null;

  const isArm = arch === 'arm64' || arch === 'aarch64';
  const archToken = isArm ? 'arm64' : 'x64';

  // Exclude separate cudart-* runtime packs when picking main llama-* server bundle
  const mainAssets = assets.filter(
    (a) => a && typeof a.name === 'string' && a.name.startsWith('llama-') && !a.name.endsWith('-ui.tar.gz')
  );

  const findFirst = (predicates) => {
    for (const pred of predicates) {
      const hit = mainAssets.find((a) => pred(a.name.toLowerCase()));
      if (hit) return hit;
    }
    return null;
  };

  if (platform === 'darwin') {
    return findFirst([
      (n) => n.includes(`bin-macos-${archToken}`) && n.endsWith('.tar.gz'),
      (n) => n.includes('bin-macos-') && n.endsWith('.tar.gz')
    ]);
  }

  if (platform === 'win32') {
    if (backend === 'cuda') {
      return findFirst([
        (n) => n.includes(`bin-win-cuda-12`) && n.includes(archToken) && n.endsWith('.zip'),
        (n) => n.includes(`bin-win-cuda`) && n.includes(archToken) && n.endsWith('.zip'),
        (n) => n.includes(`bin-win-vulkan-${archToken}.zip`),
        (n) => n.includes(`bin-win-cpu-${archToken}.zip`)
      ]);
    }
    if (backend === 'vulkan') {
      return findFirst([
        (n) => n.includes(`bin-win-vulkan-${archToken}.zip`),
        (n) => n.includes(`bin-win-cpu-${archToken}.zip`)
      ]);
    }
    return findFirst([
      (n) => n.includes(`bin-win-cpu-${archToken}.zip`),
      (n) => n.includes(`bin-win-avx2-${archToken}.zip`),
      (n) => n.includes(`bin-win-vulkan-${archToken}.zip`)
    ]);
  }

  // Linux (Ubuntu/Debian/Fedora/Arch x64 & arm64 compatible tarballs)
  if (backend === 'cuda') {
    return findFirst([
      (n) => n.includes('bin-ubuntu-cuda-12') && n.includes(archToken) && n.endsWith('.tar.gz'),
      (n) => n.includes('bin-ubuntu-cuda') && n.includes(archToken) && n.endsWith('.tar.gz'),
      (n) => n.includes(`bin-ubuntu-vulkan-${archToken}.tar.gz`),
      (n) => n.endsWith(`bin-ubuntu-${archToken}.tar.gz`)
    ]);
  }

  if (backend === 'vulkan') {
    return findFirst([
      (n) => n.includes(`bin-ubuntu-vulkan-${archToken}.tar.gz`),
      (n) => n.endsWith(`bin-ubuntu-${archToken}.tar.gz`)
    ]);
  }

  // Linux CPU default: upstream names this `llama-<tag>-bin-ubuntu-x64.tar.gz` (or `-arm64.tar.gz`)
  return findFirst([
    (n) => n.endsWith(`bin-ubuntu-${archToken}.tar.gz`),
    (n) => n.includes(`bin-ubuntu-cpu-${archToken}.tar.gz`),
    (n) => n.includes(`bin-ubuntu-vulkan-${archToken}.tar.gz`)
  ]);
}

/**
 * Recursively finds a file by exact basename inside a directory.
 */
function findFileRecursive(dir, targetName) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return null;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && entry.name === targetName) {
      return full;
    }
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const found = findFileRecursive(path.join(dir, entry.name), targetName);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Flattens extracted binary directory into engine/ root so engine/llama-server[.exe]
 * and its shared libraries (.so / .dylib / .dll) sit side-by-side.
 */
function promoteExtractedBinaries(engineDir, binName) {
  const topBin = path.join(engineDir, binName);
  if (fs.existsSync(topBin)) return topBin;

  const nestedBin = findFileRecursive(engineDir, binName);
  if (!nestedBin) return null;

  const sourceFolder = path.dirname(nestedBin);
  const siblings = fs.readdirSync(sourceFolder, { withFileTypes: true });
  for (const item of siblings) {
    const src = path.join(sourceFolder, item.name);
    const dst = path.join(engineDir, item.name);
    if (src === dst) continue;
    try {
      if (item.isFile() || item.isSymbolicLink()) {
        if (fs.existsSync(dst)) fs.unlinkSync(dst);
        fs.renameSync(src, dst);
      }
    } catch (e) {
      try {
        fs.copyFileSync(src, dst);
      } catch (copyErr) {}
    }
  }

  // Also check sibling lib/ folder (some Linux tarballs place libllama.so in ../lib)
  const parentLibDir = path.join(path.dirname(sourceFolder), 'lib');
  if (fs.existsSync(parentLibDir)) {
    for (const libItem of fs.readdirSync(parentLibDir, { withFileTypes: true })) {
      const src = path.join(parentLibDir, libItem.name);
      const dst = path.join(engineDir, libItem.name);
      if (!fs.existsSync(dst) && (libItem.isFile() || libItem.isSymbolicLink())) {
        try {
          fs.renameSync(src, dst);
        } catch (e) {
          try {
            fs.copyFileSync(src, dst);
          } catch (ce) {}
        }
      }
    }
  }

  return fs.existsSync(topBin) ? topBin : nestedBin;
}

/**
 * Main cross-platform engine installer function.
 */
async function setupEngine(options = {}) {
  const platform = options.platform || os.platform();
  const arch = options.arch || os.arch();
  const force = Boolean(options.force);
  const binName = platform === 'win32' ? 'llama-server.exe' : 'llama-server';

  if (!fs.existsSync(ENGINE_DIR)) {
    fs.mkdirSync(ENGINE_DIR, { recursive: true });
  }

  const targetBin = path.join(ENGINE_DIR, binName);
  if (fs.existsSync(targetBin) && !force) {
    console.log(`\x1b[32m[OK] ${binName} already exists in engine/. (Pass --force to re-download)\x1b[0m`);
    return { ok: true, binaryPath: targetBin, skipped: true };
  }

  const hw = evaluateHardwareProfile(
    options.backend && options.backend !== 'auto' ? options.backend : null
  );
  const selectedBackend =
    options.backend && options.backend !== 'auto' ? options.backend.toLowerCase() : hw.profile.backend;

  console.log('\x1b[36m============================================================================\x1b[0m');
  console.log('\x1b[36m  WEB-VISION v2.0 — CROSS-PLATFORM LLAMA.CPP ENGINE INSTALLER\x1b[0m');
  console.log('\x1b[36m============================================================================\x1b[0m');
  console.log(`  Platform / Arch:  ${platform} (${arch})`);
  console.log(`  Selected Backend: ${selectedBackend.toUpperCase()}`);
  console.log(`  Target Directory: ${ENGINE_DIR}\n`);

  console.log('  [*] Querying latest official release from ggml-org/llama.cpp...');
  const release = await fetchLatestLlamaRelease();
  const asset = selectReleaseAsset(release.assets || [], platform, arch, selectedBackend);

  if (!asset) {
    // macOS Homebrew fallback if no pre-built tarball matched
    if (platform === 'darwin') {
      const brewCheck = spawnSync('which', ['brew'], { encoding: 'utf8' });
      if (!brewCheck.error && brewCheck.status === 0) {
        console.log('  [>] Installing llama.cpp via Homebrew with native Metal acceleration...');
        spawnSync('brew', ['install', 'llama.cpp'], { stdio: 'inherit' });
        const sysLlama = spawnSync('which', ['llama-server'], { encoding: 'utf8' });
        if (sysLlama.status === 0 && sysLlama.stdout.trim()) {
          fs.symlinkSync(sysLlama.stdout.trim(), targetBin);
          return { ok: true, binaryPath: targetBin };
        }
      }
    }
    throw new Error(
      `No compatible pre-built llama.cpp package found in release ${release.tag_name} for ${platform}/${arch}/${selectedBackend}.`
    );
  }

  console.log(`  [+] Matched official build: ${release.tag_name} -> ${asset.name}`);
  const tempArchive = path.join(os.tmpdir(), asset.name);

  await downloadFileWithProgress(asset.browser_download_url, tempArchive, {
    label: asset.name
  });

  console.log(`  [>] Extracting engine archive into ${ENGINE_DIR}...`);
  if (asset.name.endsWith('.tar.gz') || asset.name.endsWith('.tgz')) {
    const tarRes = spawnSync('tar', ['-xzf', tempArchive, '-C', ENGINE_DIR], {
      encoding: 'utf8'
    });
    if (tarRes.status !== 0) {
      throw new Error(`Failed to extract tar.gz archive: ${tarRes.stderr || 'tar error'}`);
    }
  } else if (asset.name.endsWith('.zip')) {
    if (platform === 'win32') {
      const psRes = spawnSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          `Expand-Archive -LiteralPath '${tempArchive.replace(/'/g, "''")}' -DestinationPath '${ENGINE_DIR.replace(/'/g, "''")}' -Force`
        ],
        { encoding: 'utf8' }
      );
      if (psRes.status !== 0) {
        throw new Error(`Failed to extract zip archive: ${psRes.stderr || 'Expand-Archive error'}`);
      }
    } else {
      const unzipRes = spawnSync('unzip', ['-o', tempArchive, '-d', ENGINE_DIR], {
        encoding: 'utf8'
      });
      if (unzipRes.status !== 0) {
        throw new Error(`Failed to extract zip archive: ${unzipRes.stderr || 'unzip error'}`);
      }
    }
  }

  try {
    if (fs.existsSync(tempArchive)) fs.unlinkSync(tempArchive);
  } catch (e) {}

  const finalBin = promoteExtractedBinaries(ENGINE_DIR, binName);
  if (!finalBin || !fs.existsSync(finalBin)) {
    throw new Error(`Archive extracted, but ${binName} could not be located inside ${ENGINE_DIR}.`);
  }

  if (platform !== 'win32') {
    for (const f of fs.readdirSync(ENGINE_DIR)) {
      if (f.startsWith('llama-') || f.endsWith('.so')) {
        try {
          fs.chmodSync(path.join(ENGINE_DIR, f), 0o755);
        } catch (e) {}
      }
    }
  }

  console.log(`\n\x1b[32m[OK] Engine setup complete: ${finalBin} (${selectedBackend.toUpperCase()})\x1b[0m\n`);
  return {
    ok: true,
    releaseTag: release.tag_name,
    assetName: asset.name,
    backend: selectedBackend,
    binaryPath: finalBin
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  let backend = 'auto';
  const force = args.includes('--force') || args.includes('-f');

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--backend' && i + 1 < args.length) {
      backend = args[i + 1];
      i += 1;
    }
  }

  setupEngine({ backend, force }).catch((err) => {
    console.error(`\x1b[31m[ERROR] Engine setup failed: ${err.message}\x1b[0m`);
    process.exit(1);
  });
}

module.exports = {
  fetchLatestLlamaRelease,
  selectReleaseAsset,
  promoteExtractedBinaries,
  setupEngine
};
