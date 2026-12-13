/**
 * Web-Vision Model Manager & Hardware Safety Verifier
 *
 * Implements:
 * 1. Locked-by-default installation of the official Moondream 2 Q4_K vision stack
 *    (moondream2-q4_k.gguf + moondream2-mmproj-f16.gguf + templates/moondream.jinja).
 * 2. Smart Bring-Your-Own-Model (BYOM) resolution:
 *    - Direct .gguf URLs (including automatic Hugging Face /blob/ -> /resolve/ fix)
 *    - Hugging Face repository URLs or owner/repo IDs (via HF REST API)
 *    - Local directories or file paths (scanning .gguf, mmproj, and .jinja templates)
 * 3. Traffic-Light Hardware Compatibility Guardrail (GREEN / YELLOW / RED):
 *    Verifies GPU VRAM, CPU thread headroom, and system RAM before downloading or
 *    launching any model so oversized models never freeze the user's computer,
 *    while permitting experienced users to override RED blocks via explicit --force.
 *
 * Zero external npm dependencies.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { URL } = require('url');

const {
  PROJECT_ROOT,
  OFFICIAL_MODEL,
  expandHome,
  toPortablePath,
  saveConfig
} = require('./config-store');

const USER_AGENT = 'Web-Vision-Model-Manager/2.0 (+https://github.com/Alves404/Web-Vision)';

/**
 * Formats byte counts into human-readable MB / GB strings.
 */
function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Unknown size';
  const gb = bytes / (1024 ** 3);
  if (gb >= 1.0) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 ** 2);
  return `${mb.toFixed(1)} MB`;
}

/**
 * Classifies whether a GGUF filename is a multimodal vision projector (mmproj/clip).
 */
function isProjectorFilename(filename) {
  return /(?:mmproj|projector|vision[-_]?proj|clip[-_]?model)/i.test(path.basename(filename || ''));
}

/**
 * Parses a user-supplied link into either a direct GGUF URL or a Hugging Face repo query.
 */
function parseModelLinkInput(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') {
    throw new Error('Model link cannot be empty.');
  }

  const trimmed = rawInput.trim().replace(/^["']|["']$/g, '');

  // Shorthand Hugging Face repo: "owner/repo"
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed) && !trimmed.endsWith('.gguf')) {
    return {
      kind: 'hf-repo',
      repoId: trimmed,
      originalInput: trimmed
    };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch (err) {
    throw new Error(`Invalid URL or Hugging Face repository identifier: "${trimmed}"`);
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`Unsupported URL protocol "${parsed.protocol}". Use https:// or http://.`);
  }

  // Normalize Hugging Face URLs
  if (/^(?:www\.)?huggingface\.co$/i.test(parsed.hostname)) {
    const segments = parsed.pathname.split('/').filter(Boolean);

    // Direct file on Hugging Face (/owner/repo/blob/branch/file.gguf or /resolve/...)
    if (segments.length >= 5 && ['blob', 'resolve', 'raw'].includes(segments[2])) {
      const owner = segments[0];
      const repo = segments[1];
      const rev = segments[3];
      const fileRel = segments.slice(4).join('/');
      const directUrl = `https://huggingface.co/${owner}/${repo}/resolve/${rev}/${fileRel}`;
      return {
        kind: 'direct-url',
        url: directUrl,
        filename: path.basename(fileRel),
        repoId: `${owner}/${repo}`,
        originalInput: trimmed
      };
    }

    // Repo root or /tree/branch URL
    if (segments.length >= 2) {
      const owner = segments[0];
      const repo = segments[1].replace(/\.git$/i, '');
      const branch = segments[2] === 'tree' && segments[3] ? segments[3] : 'main';
      return {
        kind: 'hf-repo',
        repoId: `${owner}/${repo}`,
        branch,
        originalInput: trimmed
      };
    }
  }

  const cleanPathname = decodeURIComponent(parsed.pathname || '');
  const baseName = path.basename(cleanPathname) || 'custom-model.gguf';

  return {
    kind: 'direct-url',
    url: parsed.toString(),
    filename: baseName.toLowerCase().endsWith('.gguf') ? baseName : `${baseName}.gguf`,
    repoId: null,
    originalInput: trimmed
  };
}

/**
 * Low-level HTTP/HTTPS JSON getter with redirect support.
 */
function fetchJson(targetUrl, maxRedirects = 5, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const transport = parsed.protocol === 'https:' ? https : http;

    const req = transport.request(
      parsed,
      {
        method: 'GET',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json'
        },
        timeout: timeoutMs
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          if (maxRedirects <= 0) {
            return reject(new Error('Too many redirects while querying remote endpoint.'));
          }
          const nextUrl = new URL(res.headers.location, targetUrl).toString();
          return resolve(fetchJson(nextUrl, maxRedirects - 1, timeoutMs));
        }

        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`HTTP ${res.statusCode} from ${targetUrl}`));
          }
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(new Error(`Invalid JSON response from ${targetUrl}`));
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms: ${targetUrl}`));
    });
    req.on('error', reject);
    req.end();
  });
}

/**
 * Probes remote file byte size via HTTP HEAD (checking Hugging Face x-linked-size
 * and standard content-length across redirects) without downloading the file.
 */
function probeRemoteFileSize(targetUrl, maxRedirects = 6, timeoutMs = 10000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch (e) {
      return finish({ ok: false, sizeBytes: 0, error: 'Invalid URL' });
    }

    const transport = parsed.protocol === 'https:' ? https : http;
    const req = transport.request(
      parsed,
      {
        method: 'HEAD',
        headers: { 'User-Agent': USER_AGENT },
        timeout: timeoutMs
      },
      (res) => {
        const linkedSize = parseInt(res.headers['x-linked-size'], 10);
        if (Number.isFinite(linkedSize) && linkedSize > 0) {
          res.resume();
          return finish({ ok: true, sizeBytes: linkedSize, statusCode: res.statusCode });
        }

        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          if (maxRedirects <= 0) {
            return finish({ ok: false, sizeBytes: 0, error: 'Too many redirects' });
          }
          const nextUrl = new URL(res.headers.location, targetUrl).toString();
          return finish(probeRemoteFileSize(nextUrl, maxRedirects - 1, timeoutMs));
        }

        const contentLen = parseInt(res.headers['content-length'], 10);
        res.resume();
        if (res.statusCode >= 200 && res.statusCode < 400) {
          return finish({
            ok: true,
            sizeBytes: Number.isFinite(contentLen) && contentLen > 0 ? contentLen : 0,
            statusCode: res.statusCode
          });
        }
        return finish({
          ok: false,
          sizeBytes: 0,
          statusCode: res.statusCode,
          error: `HTTP ${res.statusCode}`
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      finish({ ok: false, sizeBytes: 0, error: 'HEAD request timed out' });
    });
    req.on('error', (err) => finish({ ok: false, sizeBytes: 0, error: err.message }));
    req.end();
  });
}

/**
 * Lists GGUF models, mmproj projectors, and Jinja templates inside a Hugging Face repository.
 */
async function inspectHuggingFaceRepo(repoId, branch = 'main') {
  const apiUrl = `https://huggingface.co/api/models/${repoId}?blobs=true`;
  const data = await fetchJson(apiUrl);
  const siblings = Array.isArray(data.siblings) ? data.siblings : [];

  const models = [];
  const projectors = [];
  const templates = [];

  for (const item of siblings) {
    const rfilename = item.rfilename || '';
    if (!rfilename) continue;
    const lower = rfilename.toLowerCase();
    const sizeBytes =
      (item.lfs && Number(item.lfs.size)) ||
      Number(item.size) ||
      0;
    const downloadUrl = `https://huggingface.co/${repoId}/resolve/${encodeURIComponent(branch)}/${rfilename}`;

    if (lower.endsWith('.gguf')) {
      const entry = {
        filename: path.basename(rfilename),
        rfilename,
        sizeBytes,
        sizeLabel: formatBytes(sizeBytes),
        url: downloadUrl
      };
      if (isProjectorFilename(rfilename)) {
        projectors.push(entry);
      } else {
        models.push(entry);
      }
    } else if (lower.endsWith('.jinja')) {
      templates.push({
        filename: path.basename(rfilename),
        rfilename,
        sizeBytes,
        url: downloadUrl
      });
    }
  }

  // Sort models smallest-to-largest so low-hardware-friendly quantizations appear cleanly
  models.sort((a, b) => (a.sizeBytes || Number.MAX_SAFE_INTEGER) - (b.sizeBytes || Number.MAX_SAFE_INTEGER));
  projectors.sort((a, b) => (a.sizeBytes || 0) - (b.sizeBytes || 0));

  return {
    repoId,
    models,
    projectors,
    templates
  };
}

/**
 * Scans a local directory or .gguf file path for GGUF models, optional mmproj
 * vision projectors, and optional .jinja chat templates.
 */
function scanLocalModelDirectory(rawInputPath) {
  if (!rawInputPath || typeof rawInputPath !== 'string') {
    throw new Error('Directory or file path cannot be empty.');
  }

  const resolved = path.resolve(expandHome(rawInputPath));
  if (!fs.existsSync(resolved)) {
    throw new Error(`Path does not exist on disk: "${resolved}"`);
  }

  const stat = fs.statSync(resolved);
  let baseDir = resolved;
  let explicitModelFile = null;

  if (stat.isFile()) {
    if (!resolved.toLowerCase().endsWith('.gguf')) {
      throw new Error(`Selected file is not a .gguf model weight: "${resolved}"`);
    }
    explicitModelFile = resolved;
    baseDir = path.dirname(resolved);
  } else if (!stat.isDirectory()) {
    throw new Error(`Unsupported filesystem entry: "${resolved}"`);
  }

  const candidateFiles = [];
  const collectDir = (dir, depth) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (e) {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isFile()) {
        const lower = entry.name.toLowerCase();
        if (lower.endsWith('.gguf') || lower.endsWith('.jinja')) {
          try {
            const fstat = fs.statSync(fullPath);
            candidateFiles.push({
              filename: entry.name,
              fullPath,
              sizeBytes: fstat.size,
              sizeLabel: formatBytes(fstat.size)
            });
          } catch (e) {}
        }
      } else if (entry.isDirectory() && depth < 1 && !entry.name.startsWith('.')) {
        collectDir(fullPath, depth + 1);
      }
    }
  };

  collectDir(baseDir, 0);

  const models = [];
  const projectors = [];
  const templates = [];

  for (const f of candidateFiles) {
    if (f.filename.toLowerCase().endsWith('.jinja')) {
      templates.push(f);
    } else if (isProjectorFilename(f.filename)) {
      projectors.push(f);
    } else {
      models.push(f);
    }
  }

  // If the user explicitly pointed to a single .gguf file, put it first
  if (explicitModelFile) {
    models.sort((a, b) => (a.fullPath === explicitModelFile ? -1 : b.fullPath === explicitModelFile ? 1 : a.sizeBytes - b.sizeBytes));
  } else {
    models.sort((a, b) => a.sizeBytes - b.sizeBytes);
  }

  return {
    baseDir,
    explicitModelFile,
    models,
    projectors,
    templates
  };
}

/**
 * Evaluates a model's memory footprint against host hardware (GPU VRAM, CPU cores,
 * Total & Free RAM) to prevent desktop freezes, swap thrashing, or GPU OOM resets.
 *
 * Traffic Light Verdicts:
 * - 'green' : Safe & optimal for host hardware.
 * - 'yellow': Runnable with automatic thread/context/layer throttling to protect OS fluidity.
 * - 'red'   : Blocked by default (high risk of freezing PC or OOM crash). Requires --force.
 */
function assessModelCompatibility(modelBytes, mmprojBytes = 0, hwProfile = null) {
  const sys = (hwProfile && hwProfile.system) || {
    logicalCores: 4,
    safeThreads: 2,
    totalRamGb: 8.0,
    freeRamGb: 4.0
  };
  const primaryGpu = hwProfile && hwProfile.gpu ? hwProfile.gpu.primary : null;
  const baseProfile = (hwProfile && hwProfile.profile) || {
    backend: 'cpu',
    gpuLayers: 0,
    ctxSize: 1536,
    batchSize: 256,
    threads: Math.max(1, (sys.logicalCores || 4) - 2)
  };

  const knownModelBytes = Number(modelBytes) > 0 ? Number(modelBytes) : OFFICIAL_MODEL.approxTextBytes;
  const knownMmprojBytes = Number(mmprojBytes) > 0 ? Number(mmprojBytes) : 0;
  const totalWeightBytes = knownModelBytes + knownMmprojBytes;
  const totalWeightGb = Number((totalWeightBytes / (1024 ** 3)).toFixed(2));

  // Runtime estimate: weights + ~20% runtime tensor buffers + ~0.55 GB KV cache / server overhead
  const kvAndServerGb = 0.55;
  const estimatedRuntimeGb = Number((totalWeightGb * 1.18 + kvAndServerGb).toFixed(2));

  const totalRamGb = Number(sys.totalRamGb) || 8.0;
  const freeRamGb = Number(sys.freeRamGb) || totalRamGb * 0.5;
  const logicalCores = Number(sys.logicalCores) || 4;
  const vramGb = primaryGpu && Number(primaryGpu.vramGb) > 0 ? Number(primaryGpu.vramGb) : 0;
  const backend = baseProfile.backend || 'cpu';

  // Always reserve memory for the Operating System, Google Chrome, and the AI Coding IDE
  let osReserveGb = 2.4;
  if (totalRamGb >= 16) osReserveGb = 3.2;
  else if (totalRamGb >= 12) osReserveGb = 2.8;
  else if (totalRamGb < 8) osReserveGb = 1.8;

  const safeSystemRamCeilingGb = Number(Math.max(0.8, totalRamGb - osReserveGb).toFixed(2));
  const combinedHardwarePoolGb =
    backend !== 'cpu' && vramGb >= 2.0 && primaryGpu && primaryGpu.vendor !== 'Apple'
      ? Number((safeSystemRamCeilingGb + vramGb * 0.85).toFixed(2))
      : safeSystemRamCeilingGb;

  const safeThreads = Math.max(
    1,
    logicalCores > 6 ? logicalCores - 2 : logicalCores > 2 ? logicalCores - 1 : 1
  );

  // 1. RED — Critical hardware risk (would stall OS / mouse / browser / IDE)
  if (totalRamGb < 3.5) {
    return {
      level: 'red',
      badge: 'RED (BLOCKED - CRITICAL LOW RAM)',
      blocked: true,
      totalWeightGb,
      estimatedRuntimeGb,
      safeBudgetGb: combinedHardwarePoolGb,
      reason: `Host machine has only ${totalRamGb} GB total RAM. Running a local LLM alongside Chrome and an IDE requires at least 4 GB RAM.`,
      recommendation: 'Keep local server disabled or add system memory; use --force only on headless swap-backed hosts.',
      adjustedParams: {
        gpuLayers: 0,
        ctxSize: 1024,
        batchSize: 128,
        threads: 1
      }
    };
  }

  if (estimatedRuntimeGb > combinedHardwarePoolGb) {
    return {
      level: 'red',
      badge: 'RED (BLOCKED - EXCEEDS SAFE HARDWARE HEADROOM)',
      blocked: true,
      totalWeightGb,
      estimatedRuntimeGb,
      safeBudgetGb: combinedHardwarePoolGb,
      reason:
        `Model requires ~${estimatedRuntimeGb} GB active memory (${totalWeightGb} GB weights + KV cache), ` +
        `exceeding your safe hardware budget of ${combinedHardwarePoolGb} GB (reserving ${osReserveGb} GB for OS, Chrome & IDE).`,
      recommendation:
        `Use the pinned official Moondream 2 Q4_K stack (~1.67 GB weights / ~2.2 GB active) to keep your computer fast and responsive.`,
      adjustedParams: {
        gpuLayers: vramGb >= 2.0 ? 10 : 0,
        ctxSize: 1024,
        batchSize: 128,
        threads: Math.max(1, Math.min(2, safeThreads))
      }
    };
  }

  if (logicalCores <= 2 && totalWeightGb > 2.6 && backend === 'cpu') {
    return {
      level: 'red',
      badge: 'RED (BLOCKED - CPU STARVATION RISK)',
      blocked: true,
      totalWeightGb,
      estimatedRuntimeGb,
      safeBudgetGb: combinedHardwarePoolGb,
      reason:
        `Dual-core CPU without GPU acceleration detected. A ${totalWeightGb} GB model on 2 CPU threads would cause multi-second UI freezes and request timeouts.`,
      recommendation:
        `Install the pinned Moondream 2 Q4_K stack (~877 MB text model) which runs cleanly on 1-2 worker threads.`,
      adjustedParams: {
        gpuLayers: 0,
        ctxSize: 1024,
        batchSize: 128,
        threads: 1
      }
    };
  }

  // 2. YELLOW — Runnable, but requires automatic protective throttling
  const needsPartialGpuOffload = backend !== 'cpu' && vramGb > 0 && vramGb < totalWeightGb + 0.7;
  const heavyRamRatio = estimatedRuntimeGb > combinedHardwarePoolGb * 0.68;
  const lowCurrentFreeRam = freeRamGb > 0 && estimatedRuntimeGb > freeRamGb + 0.5;

  if (needsPartialGpuOffload || heavyRamRatio || lowCurrentFreeRam) {
    let throttledLayers = baseProfile.gpuLayers;
    if (backend === 'cpu') {
      throttledLayers = 0;
    } else if (needsPartialGpuOffload) {
      const fitFraction = Math.min(0.85, (vramGb * 0.75) / Math.max(0.5, totalWeightGb));
      throttledLayers = Math.max(6, Math.min(24, Math.round(fitFraction * 28)));
    }

    const throttledCtx = Math.min(baseProfile.ctxSize || 1536, totalRamGb <= 8 ? 1024 : 1536);
    const throttledBatch = Math.min(baseProfile.batchSize || 256, 256);
    const throttledThreads = Math.max(1, Math.min(safeThreads, Math.ceil(logicalCores * 0.65)));

    const advisories = [];
    if (needsPartialGpuOffload) {
      advisories.push(`GPU VRAM (${vramGb} GB) is smaller than full model footprint; capped offload to ${throttledLayers} layers.`);
    }
    if (heavyRamRatio || lowCurrentFreeRam) {
      advisories.push(`Reduced context window (${throttledCtx}) and reserved CPU cores (${throttledThreads}/${logicalCores} threads) to keep desktop responsive.`);
    }

    return {
      level: 'yellow',
      badge: 'YELLOW (COMPATIBLE WITH AUTO-THROTTLING)',
      blocked: false,
      totalWeightGb,
      estimatedRuntimeGb,
      safeBudgetGb: combinedHardwarePoolGb,
      reason: advisories.join(' '),
      recommendation:
        totalWeightGb > 2.2
          ? 'Auto-protection active. For maximum speed and lowest memory usage, Moondream 2 Q4_K (~1.67 GB) remains recommended.'
          : 'Auto-protection active to preserve smooth desktop multitasking.',
      adjustedParams: {
        gpuLayers: throttledLayers,
        ctxSize: throttledCtx,
        batchSize: throttledBatch,
        threads: throttledThreads
      }
    };
  }

  // 3. GREEN — Plenty of VRAM / RAM / CPU headroom
  return {
    level: 'green',
    badge: 'GREEN (OPTIMAL HARDWARE FIT)',
    blocked: false,
    totalWeightGb,
    estimatedRuntimeGb,
    safeBudgetGb: combinedHardwarePoolGb,
    reason:
      `Estimated ~${estimatedRuntimeGb} GB active footprint fits comfortably within your ${combinedHardwarePoolGb} GB safe hardware budget.`,
    recommendation: 'Full adaptive acceleration enabled with zero risk to OS responsiveness.',
    adjustedParams: {
      gpuLayers: baseProfile.gpuLayers,
      ctxSize: baseProfile.ctxSize,
      batchSize: baseProfile.batchSize,
      threads: baseProfile.threads
    }
  };
}

/**
 * Downloads a remote file to disk with redirect support, atomic .part rename,
 * and optional progress callback / TTY progress bar.
 */
function downloadFileWithProgress(targetUrl, destPath, options = {}) {
  const maxRedirects = options.maxRedirects !== undefined ? options.maxRedirects : 6;
  const label = options.label || path.basename(destPath);
  const quiet = Boolean(options.quiet);

  return new Promise((resolve, reject) => {
    const destDir = path.dirname(destPath);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    const partPath = `${destPath}.part`;

    const startRequest = (currentUrl, redirectsLeft) => {
      let parsed;
      try {
        parsed = new URL(currentUrl);
      } catch (err) {
        return reject(new Error(`Invalid download URL: ${currentUrl}`));
      }

      const transport = parsed.protocol === 'https:' ? https : http;
      const req = transport.get(
        parsed,
        {
          headers: { 'User-Agent': USER_AGENT }
        },
        (res) => {
          if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
            res.resume();
            if (redirectsLeft <= 0) {
              return reject(new Error(`Too many redirects downloading ${label}`));
            }
            const nextUrl = new URL(res.headers.location, currentUrl).toString();
            return startRequest(nextUrl, redirectsLeft - 1);
          }

          if (res.statusCode < 200 || res.statusCode >= 300) {
            res.resume();
            return reject(new Error(`Download failed for ${label}: HTTP ${res.statusCode}`));
          }

          const totalBytes = parseInt(res.headers['content-length'], 10) || 0;
          let downloadedBytes = 0;
          let lastRender = 0;

          const fileStream = fs.createWriteStream(partPath);

          res.on('data', (chunk) => {
            downloadedBytes += chunk.length;
            if (typeof options.onProgress === 'function') {
              options.onProgress(downloadedBytes, totalBytes);
            } else if (!quiet && process.stdout.isTTY) {
              const now = Date.now();
              if (now - lastRender > 120 || (totalBytes > 0 && downloadedBytes >= totalBytes)) {
                lastRender = now;
                if (totalBytes > 0) {
                  const pct = Math.min(100, Math.round((downloadedBytes / totalBytes) * 100));
                  const filled = Math.round(pct / 4);
                  const bar = '#'.repeat(filled) + '-'.repeat(25 - filled);
                  process.stdout.write(
                    `\r  [>] ${label}: [${bar}] ${pct}% (${formatBytes(downloadedBytes)} / ${formatBytes(totalBytes)})   `
                  );
                } else {
                  process.stdout.write(`\r  [>] ${label}: ${formatBytes(downloadedBytes)} downloaded...   `);
                }
              }
            }
          });

          res.pipe(fileStream);

          fileStream.on('finish', () => {
            fileStream.close(() => {
              if (!quiet && process.stdout.isTTY) {
                process.stdout.write('\n');
              }
              try {
                if (fs.existsSync(destPath)) {
                  fs.unlinkSync(destPath);
                }
                fs.renameSync(partPath, destPath);
                resolve({ destPath, bytes: downloadedBytes });
              } catch (renameErr) {
                reject(renameErr);
              }
            });
          });

          fileStream.on('error', (err) => {
            try {
              if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
            } catch (e) {}
            reject(err);
          });
        }
      );

      req.on('error', (err) => {
        try {
          if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
        } catch (e) {}
        reject(err);
      });
    };

    startRequest(targetUrl, maxRedirects);
  });
}

/**
 * Installs and pins the official Moondream 2 Q4_K vision stack:
 * - models/moondream2-q4_k.gguf (~877 MB)
 * - models/moondream2-mmproj-f16.gguf (~868 MB)
 * - templates/moondream.jinja
 */
async function installOfficialMoondream(options = {}) {
  const rootDir = options.rootDir || PROJECT_ROOT;
  const modelsDir = path.join(rootDir, 'models');
  const forceDownload = Boolean(options.forceDownload);
  const quiet = Boolean(options.quiet);
  const log = quiet ? () => {} : console.log;

  if (!fs.existsSync(modelsDir)) {
    fs.mkdirSync(modelsDir, { recursive: true });
  }

  const mmprojDest = path.join(modelsDir, OFFICIAL_MODEL.mmprojFilename);
  const textDest = path.join(modelsDir, OFFICIAL_MODEL.textFilename);
  const templateDest = path.join(rootDir, OFFICIAL_MODEL.templateRelPath);

  if (!fs.existsSync(templateDest)) {
    const tplDir = path.dirname(templateDest);
    if (!fs.existsSync(tplDir)) fs.mkdirSync(tplDir, { recursive: true });
    fs.writeFileSync(
      templateDest,
      "{% for m in messages %}{% if m.role == 'user' %}{{ m.content + '\\n\\nAnswer:' }}{% endif %}{% endfor %}\n",
      'utf8'
    );
  }

  if (fs.existsSync(mmprojDest) && !forceDownload) {
    log(`  [OK] Official vision projector already installed: ${OFFICIAL_MODEL.mmprojFilename}`);
  } else {
    log(`  [>] Downloading Official Vision Projector (${OFFICIAL_MODEL.mmprojFilename}, ~868 MB)...`);
    await downloadFileWithProgress(OFFICIAL_MODEL.mmprojUrl, mmprojDest, {
      label: OFFICIAL_MODEL.mmprojFilename,
      quiet
    });
    log(`  [OK] Vision projector saved to models/${OFFICIAL_MODEL.mmprojFilename}`);
  }

  if (fs.existsSync(textDest) && !forceDownload) {
    log(`  [OK] Official quantized text model already installed: ${OFFICIAL_MODEL.textFilename}`);
  } else {
    log(`  [>] Downloading Official Quantized Text Model (${OFFICIAL_MODEL.textFilename}, ~877 MB)...`);
    await downloadFileWithProgress(OFFICIAL_MODEL.textUrl, textDest, {
      label: OFFICIAL_MODEL.textFilename,
      quiet
    });
    log(`  [OK] Text model saved to models/${OFFICIAL_MODEL.textFilename}`);
  }

  const savedConfig = saveConfig({
    model: {
      source: OFFICIAL_MODEL.id,
      name: OFFICIAL_MODEL.name,
      modelPath: toPortablePath(textDest, rootDir),
      mmprojPath: toPortablePath(mmprojDest, rootDir),
      chatTemplatePath: OFFICIAL_MODEL.templateRelPath,
      customUrl: null,
      customMmprojUrl: null,
      customDirectory: null,
      forcedOverride: Boolean(options.forcedOverride)
    }
  });

  return {
    config: savedConfig,
    modelPath: textDest,
    mmprojPath: mmprojDest,
    templatePath: templateDest
  };
}

module.exports = {
  formatBytes,
  isProjectorFilename,
  parseModelLinkInput,
  probeRemoteFileSize,
  inspectHuggingFaceRepo,
  scanLocalModelDirectory,
  assessModelCompatibility,
  downloadFileWithProgress,
  installOfficialMoondream
};
