/**
 * Web-Vision v2.0 Zero-Dependency Automated Test Suite
 *
 * Verifies:
 * 1. Licensing & cross-platform package.json invariants
 * 2. Configuration store round-trip & pinned official Moondream 2 Q4_K registry
 * 3. Multi-tier hardware profiler across Linux, Windows & macOS hardware simulations
 * 4. BYOM link/HF parser, local folder scanner, and Hardware Safety Traffic Light
 * 5. Cross-platform llama.cpp GitHub release asset selector
 * 6. Vision bridge DOM serialization, fast-path, and 4-layer candidate matcher
 * 7. Token-efficiency benchmark proof (>99% vs Full Cloud VLM + DOM)
 * 8. CLI entrypoint subcommands & JS/Bash syntax checks
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

// Some Windows workspaces allow child processes but deny named pipes.
function runProcess(command, args, options) {
  const result = spawnSync(command, args, options);
  if (process.platform !== 'win32' || result.error?.code !== 'EPERM' || result.pid) return result;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wv-cli-'));
  const files = ['stdin', 'stdout', 'stderr'].map(name => path.join(dir, name));
  const handles = [];
  try {
    fs.writeFileSync(files[0], options.input || '');
    files.forEach((file, i) => handles.push(fs.openSync(file, i ? 'w' : 'r')));
    const child = spawnSync(command, args, { cwd: options.cwd, stdio: handles });
    if (child.error) throw child.error;
    return { status: child.status, stdout: fs.readFileSync(files[1], 'utf8'), stderr: fs.readFileSync(files[2], 'utf8') };
  } finally {
    handles.forEach(fd => fs.closeSync(fd));
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const PROJECT_ROOT = path.resolve(__dirname, '..');

const {
  OFFICIAL_MODEL,
  getDefaultConfig,
  loadConfig,
  saveConfig,
  expandHome,
  resolveModelPaths
} = require('../src/config-store');
const { evaluateHardwareProfile, buildLlamaArgs } = require('../src/hardware-detector');
const {
  parseModelLinkInput,
  scanLocalModelDirectory,
  assessModelCompatibility
} = require('../src/model-manager');
const { selectReleaseAsset } = require('./setup-engine');
const {
  formatDenseDOMSummary,
  matchDomCandidate,
  tryFastPath
} = require('../src/vision-bridge');
const {
  calculateCloudVisionTokens,
  generateSyntheticViewportPng,
  runBenchmarkSuite
} = require('./benchmark');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  \x1b[32m[PASS]\x1b[0m ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  \x1b[31m[FAIL]\x1b[0m ${name}`);
    console.error(`         ${err && err.stack ? err.stack : err}`);
  }
}

async function main() {
  console.log('\x1b[36m============================================================================\x1b[0m');
  console.log('\x1b[36m  WEB-VISION v2.0 — AUTOMATED VERIFICATION SUITE\x1b[0m');
  console.log('\x1b[36m============================================================================\x1b[0m\n');

  await runTest('Licensing files (AGPL-3.0 primary + Apache-2.0 permissive/alternative) & cross-platform package.json', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
    assert.strictEqual(pkg.version, '2.0.0');
    assert.strictEqual(pkg.license, 'AGPL-3.0-only');
    assert.strictEqual(pkg.bin['web-vision'], 'bin/web-vision.js');

    for (const [scriptName, cmd] of Object.entries(pkg.scripts)) {
      assert.ok(
        !cmd.toLowerCase().includes('powershell'),
        `package.json script "${scriptName}" must be cross-platform and not hardcode powershell`
      );
    }

    const agpl = fs.readFileSync(path.join(PROJECT_ROOT, 'LICENSE'), 'utf8');
    const apache = fs.readFileSync(path.join(PROJECT_ROOT, 'LICENSE-APACHE'), 'utf8');
    const policy = fs.readFileSync(path.join(PROJECT_ROOT, 'LICENSING.md'), 'utf8');

    assert.ok(agpl.includes('GNU AFFERO GENERAL PUBLIC LICENSE'));
    assert.ok(apache.includes('Apache License'));
    assert.ok(policy.includes('AGPL-3.0') && policy.includes('Apache-2.0'));
  });

  await runTest('Config store defaults to Hybrid Mode & exact pinned Moondream 2 Q4_K stack', () => {
    const def = getDefaultConfig();
    assert.strictEqual(def.mode, 'hybrid');
    assert.strictEqual(def.model.source, 'official-moondream2');
    assert.strictEqual(def.model.modelPath, 'models/moondream2-q4_k.gguf');
    assert.strictEqual(def.model.mmprojPath, 'models/moondream2-mmproj-f16.gguf');
    assert.strictEqual(def.model.chatTemplatePath, 'templates/moondream.jinja');
    assert.ok(OFFICIAL_MODEL.textUrl.includes('corono1/moondream2-2b-q4_k_m-gguf'));
    assert.ok(OFFICIAL_MODEL.mmprojUrl.includes('moondream/moondream2-gguf'));

    const tmpCfg = path.join(os.tmpdir(), `wv-cfg-test-${process.pid}.json`);
    try {
      saveConfig({ mode: 'standalone', primaryIde: 'cursor', model: { forcedOverride: true } }, tmpCfg);
      const loaded = loadConfig(tmpCfg);
      assert.strictEqual(loaded.mode, 'standalone');
      assert.strictEqual(loaded.primaryIde, 'cursor');
      assert.strictEqual(loaded.model.forcedOverride, true);
      assert.ok(expandHome('~/models/test.gguf').startsWith(os.homedir()));
    } finally {
      if (fs.existsSync(tmpCfg)) fs.unlinkSync(tmpCfg);
    }
  });

  await runTest('Hardware detector classifies Low-RAM CPU, iGPU, Mid-Range GPU, RTX Workstation & Apple Silicon accurately', () => {
    const lowCpu = evaluateHardwareProfile(null, {
      platform: 'linux',
      arch: 'x64',
      logicalCores: 2,
      totalRamGb: 6.0,
      freeRamGb: 4.2,
      gpus: []
    });
    assert.strictEqual(lowCpu.profile.tier, 4);
    assert.strictEqual(lowCpu.profile.backend, 'cpu');
    assert.strictEqual(lowCpu.profile.ctxSize, 1024);
    assert.strictEqual(lowCpu.profile.threads, 1);

    const entryIgpu = evaluateHardwareProfile(null, {
      platform: 'linux',
      arch: 'x64',
      logicalCores: 4,
      totalRamGb: 8.0,
      freeRamGb: 4.5,
      gpus: [{ vendor: 'Intel', name: 'Intel Iris Xe Graphics', vramMb: 1536, vramGb: 1.5 }]
    });
    assert.strictEqual(entryIgpu.profile.tier, 1);
    assert.strictEqual(entryIgpu.profile.backend, 'vulkan');
    assert.strictEqual(entryIgpu.profile.gpuLayers, 15);

    const midGpu = evaluateHardwareProfile(null, {
      platform: 'win32',
      arch: 'x64',
      logicalCores: 8,
      totalRamGb: 16.0,
      freeRamGb: 10.0,
      gpus: [{ vendor: 'AMD', name: 'AMD Radeon RX 580', vramMb: 4096, vramGb: 4.0 }]
    });
    assert.strictEqual(midGpu.profile.tier, 2);
    assert.strictEqual(midGpu.profile.backend, 'vulkan');
    assert.strictEqual(midGpu.profile.gpuLayers, 99);

    const proRtx = evaluateHardwareProfile(null, {
      platform: 'linux',
      arch: 'x64',
      logicalCores: 16,
      totalRamGb: 32.0,
      freeRamGb: 24.0,
      gpus: [{ vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 4080', vramMb: 16384, vramGb: 16.0 }]
    });
    assert.strictEqual(proRtx.profile.tier, 3);
    assert.strictEqual(proRtx.profile.backend, 'cuda');
    assert.strictEqual(proRtx.profile.ctxSize, 4096);

    const macMetal = evaluateHardwareProfile(null, {
      platform: 'darwin',
      arch: 'arm64',
      logicalCores: 10,
      totalRamGb: 16.0,
      freeRamGb: 9.0,
      gpus: [{ vendor: 'Apple', name: 'Apple M2', vramMb: 10649, vramGb: 10.4 }]
    });
    assert.strictEqual(macMetal.profile.tier, 3);
    assert.strictEqual(macMetal.profile.backend, 'metal');

    // Custom single-file model without mmproj omits --mmproj flag cleanly
    const customCfg = getDefaultConfig();
    customCfg.model = {
      source: 'custom-directory',
      name: 'custom-vision.gguf',
      modelPath: '/tmp/custom-vision.gguf',
      mmprojPath: null,
      chatTemplatePath: null
    };
    const customPlan = buildLlamaArgs(midGpu, { config: customCfg });
    assert.ok(!customPlan.args.includes('--mmproj'));
    const resolved = resolveModelPaths(customCfg);
    assert.strictEqual(resolved.mmprojFile, null);
  });

  await runTest('BYOM link parser normalizes Hugging Face /blob/ URLs, repo links, and local directory scans', () => {
    const blobParsed = parseModelLinkInput(
      'https://huggingface.co/corono1/moondream2-2b-q4_k_m-gguf/blob/main/moondream2-text-model-q4_k_m.gguf'
    );
    assert.strictEqual(blobParsed.kind, 'direct-url');
    assert.ok(blobParsed.url.includes('/resolve/main/'));

    const repoParsed = parseModelLinkInput('https://huggingface.co/moondream/moondream2-gguf');
    assert.strictEqual(repoParsed.kind, 'hf-repo');
    assert.strictEqual(repoParsed.repoId, 'moondream/moondream2-gguf');

    const shorthandParsed = parseModelLinkInput('vikhyat/moondream2');
    assert.strictEqual(shorthandParsed.kind, 'hf-repo');

    // Temporary directory scan test
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wv-scan-'));
    try {
      fs.writeFileSync(path.join(tmpDir, 'custom-q4_k.gguf'), Buffer.alloc(1024));
      fs.writeFileSync(path.join(tmpDir, 'custom-mmproj-f16.gguf'), Buffer.alloc(512));
      fs.writeFileSync(path.join(tmpDir, 'chat.jinja'), '{{ messages }}');

      const scan = scanLocalModelDirectory(tmpDir);
      assert.strictEqual(scan.models.length, 1);
      assert.strictEqual(scan.models[0].filename, 'custom-q4_k.gguf');
      assert.strictEqual(scan.projectors.length, 1);
      assert.strictEqual(scan.projectors[0].filename, 'custom-mmproj-f16.gguf');
      assert.strictEqual(scan.templates.length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await runTest('Hardware Safety Traffic Light enforces GREEN, YELLOW throttling & RED freeze protection', () => {
    const midHost = evaluateHardwareProfile(null, {
      platform: 'linux',
      logicalCores: 8,
      totalRamGb: 16.0,
      freeRamGb: 12.0,
      gpus: [{ vendor: 'AMD', name: 'RX 580', vramMb: 4096, vramGb: 4.0 }]
    });

    const greenVerdict = assessModelCompatibility(919494048, 909777984, midHost);
    assert.strictEqual(greenVerdict.level, 'green');
    assert.strictEqual(greenVerdict.blocked, false);

    const lowVramHost = evaluateHardwareProfile(null, {
      platform: 'win32',
      logicalCores: 4,
      totalRamGb: 8.0,
      freeRamGb: 5.0,
      gpus: [{ vendor: 'Intel', name: 'Intel UHD Graphics', vramMb: 1536, vramGb: 1.5 }]
    });
    const yellowVerdict = assessModelCompatibility(919494048, 909777984, lowVramHost);
    assert.strictEqual(yellowVerdict.level, 'yellow');
    assert.strictEqual(yellowVerdict.blocked, false);
    assert.ok(yellowVerdict.adjustedParams.gpuLayers < 99);

    // 14 GB oversized model on 8 GB CPU laptop MUST trigger RED block
    const budgetLaptop = evaluateHardwareProfile(null, {
      platform: 'linux',
      logicalCores: 4,
      totalRamGb: 8.0,
      freeRamGb: 5.0,
      gpus: []
    });
    const redVerdict = assessModelCompatibility(14 * 1024 ** 3, 0, budgetLaptop);
    assert.strictEqual(redVerdict.level, 'red');
    assert.strictEqual(redVerdict.blocked, true);

    // Dual-core CPU starvation protection on >2.6 GB weights
    const dualCoreVm = evaluateHardwareProfile(null, {
      platform: 'linux',
      logicalCores: 2,
      totalRamGb: 8.0,
      freeRamGb: 6.0,
      gpus: []
    });
    const dualCoreRed = assessModelCompatibility(3.5 * 1024 ** 3, 0, dualCoreVm);
    assert.strictEqual(dualCoreRed.level, 'red');
    assert.strictEqual(dualCoreRed.blocked, true);
  });

  await runTest('Cross-platform llama.cpp asset matcher selects exact Linux, macOS, and Windows archives', () => {
    const sampleAssets = [
      { name: 'cudart-llama-b13171-bin-ubuntu-cuda-12.8-x64.tar.gz' },
      { name: 'llama-b13171-bin-ubuntu-x64.tar.gz' },
      { name: 'llama-b13171-bin-ubuntu-arm64.tar.gz' },
      { name: 'llama-b13171-bin-ubuntu-vulkan-x64.tar.gz' },
      { name: 'llama-b13171-bin-ubuntu-cuda-12.8-x64.tar.gz' },
      { name: 'llama-b13171-bin-macos-arm64.tar.gz' },
      { name: 'llama-b13171-bin-win-cpu-x64.zip' },
      { name: 'llama-b13171-bin-win-vulkan-x64.zip' },
      { name: 'llama-b13171-bin-win-cuda-12.4-x64.zip' }
    ];

    assert.strictEqual(
      selectReleaseAsset(sampleAssets, 'linux', 'x64', 'cpu').name,
      'llama-b13171-bin-ubuntu-x64.tar.gz'
    );
    assert.strictEqual(
      selectReleaseAsset(sampleAssets, 'linux', 'x64', 'vulkan').name,
      'llama-b13171-bin-ubuntu-vulkan-x64.tar.gz'
    );
    assert.strictEqual(
      selectReleaseAsset(sampleAssets, 'linux', 'x64', 'cuda').name,
      'llama-b13171-bin-ubuntu-cuda-12.8-x64.tar.gz'
    );
    assert.strictEqual(
      selectReleaseAsset(sampleAssets, 'darwin', 'arm64', 'metal').name,
      'llama-b13171-bin-macos-arm64.tar.gz'
    );
    assert.strictEqual(
      selectReleaseAsset(sampleAssets, 'win32', 'x64', 'vulkan').name,
      'llama-b13171-bin-win-vulkan-x64.zip'
    );
    assert.strictEqual(
      selectReleaseAsset(sampleAssets, 'win32', 'x64', 'cpu').name,
      'llama-b13171-bin-win-cpu-x64.zip'
    );
  });

  await runTest('Vision bridge dense DOM serializer, fast-path, and 4-layer intelligent matcher', () => {
    const dom = {
      question: 'Select primary database engine',
      elements: [
        { idx: 0, tag: 'INPUT', type: 'radio', id: 'opt_pg', text: 'A) PostgreSQL', x: 300, y: 200 },
        { idx: 1, tag: 'INPUT', type: 'radio', id: 'opt_my', text: 'B) MySQL', x: 300, y: 250 },
        { idx: 2, tag: 'BUTTON', type: 'button', id: 'btn_next', text: 'Next Step', x: 600, y: 420 }
      ]
    };

    const dense = formatDenseDOMSummary(dom);
    assert.ok(dense.includes('(R0)') && dense.includes('[BTN]'));

    const fast = tryFastPath('Click Next Step', dom);
    assert.strictEqual(fast.id, 'btn_next');

    assert.strictEqual(matchDomCandidate('ID: opt_my', dom).id, 'opt_my');
    assert.strictEqual(matchDomCandidate('The best answer is Option B', dom).id, 'opt_my');
    assert.strictEqual(matchDomCandidate('Choose PostgreSQL', dom).id, 'opt_pg');
    assert.strictEqual(matchDomCandidate('Action: click(305, 248)', dom).id, 'opt_my');
  });

  await require('./hybrid-tests')(runTest, runProcess);

  await runTest('Benchmark token proof verifies >99% efficiency in ideal Hybrid flow & valid PNG generation', async () => {
    const vt = calculateCloudVisionTokens(1280, 720);
    assert.strictEqual(vt.openaiHighDetail, 1105);
    assert.strictEqual(vt.anthropicClaude, 1229);

    const tmpPng = path.join(os.tmpdir(), `wv-png-test-${process.pid}.png`);
    try {
      const bytes = generateSyntheticViewportPng(tmpPng, 160, 90);
      assert.ok(bytes > 100);
      const header = fs.readFileSync(tmpPng).subarray(0, 8);
      assert.deepStrictEqual([...header], [137, 80, 78, 71, 13, 10, 26, 10]);
    } finally {
      if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
    }

    const bench = await runBenchmarkSuite({ quiet: true, skipLive: true });
    assert.ok(
      bench.tokenProof.savingsVsFullAgentPct >= 99.0,
      `Expected >= 99% savings vs full Cloud VLM + DOM, got ${bench.tokenProof.savingsVsFullAgentPct}%`
    );
    assert.ok(bench.tokenProof.savingsVsScreenshotOnlyPct >= 95.0);
  });

  await runTest('CLI eye animation fits compact terminals and resolves to the full logo', () => {
    const { stripVTControlCharacters } = require('util');
    const { introFrames, introPalette } = require('../src/intro');
    const { ASCII_LOGO_LINES } = require('../src/cli-panel');
    const width = Math.max(...ASCII_LOGO_LINES.map(line => line.length)) + 4;
    for (let height = 9; height <= 16; height++) {
      const frames = [...introFrames(ASCII_LOGO_LINES, width, introPalette(24), height)];
      for (const { rows } of frames) {
        assert.strictEqual(rows.length, height);
        for (const row of rows) {
          const text = stripVTControlCharacters(row);
          assert.ok(text.length <= width && /^[ -~]*$/.test(text));
          assert.ok(!text.includes('undefined'));
        }
      }
      const last = frames.at(-1).rows.map(stripVTControlCharacters).filter(Boolean);
      assert.deepStrictEqual(last, ASCII_LOGO_LINES.map(line => '  ' + line));
    }
  });

  await runTest('CLI flags (--version, --help, --hardware, --ide) & JS/Bash syntax validation', () => {
    const cliBin = path.join(PROJECT_ROOT, 'bin', 'web-vision.js');
    for (const flag of ['--version', '--help', '--hardware', '--ide']) {
      const res = runProcess(process.execPath, [cliBin, '--no-anim', flag], {
        encoding: 'utf8',
        cwd: PROJECT_ROOT
      });
      assert.strictEqual(res.status, 0, `CLI flag ${flag} exited with ${res.status}: ${res.stderr}`);
      assert.ok(res.stdout.trim().length > 0);
    }

    const replRes = runProcess(process.execPath, [cliBin, '--no-anim'], {
      input: '/help\n/exit\n',
      encoding: 'utf8',
      cwd: PROJECT_ROOT
    });
    assert.strictEqual(replRes.status, 0, `Piped REPL exited with ${replRes.status}: ${replRes.stderr}`);
    assert.ok(replRes.stdout.includes('Available Slash Commands') && replRes.stdout.includes('Goodbye'));

    const jsFiles = [
      'bin/web-vision.js',
      'src/action-validation.js',
      'src/cli-panel.js',
      'src/config-store.js',
      'src/dom-extractor.js',
      'src/hardware-detector.js',
      'src/intro.js',
      'src/model-manager.js',
      'src/qa-task-runner.js',
      'src/vision-bridge.js',
      'scripts/benchmark.js',
      'scripts/doctor.js',
      'scripts/download-models.js',
      'scripts/setup-engine.js',
      'scripts/setup-mcp.js',
      'scripts/test-suite.js'
    ];

    for (const rel of jsFiles) {
      const chk = runProcess(process.execPath, ['--check', path.join(PROJECT_ROOT, rel)], {
        encoding: 'utf8'
      });
      assert.strictEqual(chk.status, 0, `Syntax check failed for ${rel}: ${chk.stderr}`);
    }

    if (os.platform() !== 'win32') {
      const shFiles = [
        'scripts/install.sh',
        'scripts/download-models.sh',
        'scripts/setup-engine.sh',
        'scripts/start-auto.sh'
      ];
      for (const rel of shFiles) {
        const shChk = spawnSync('bash', ['-n', path.join(PROJECT_ROOT, rel)], {
          encoding: 'utf8'
        });
        assert.strictEqual(shChk.status, 0, `Bash syntax check failed for ${rel}: ${shChk.stderr}`);
      }
    }
  });

  console.log('\n\x1b[36m----------------------------------------------------------------------------\x1b[0m');
  if (failed === 0) {
    console.log(`\x1b[32m\x1b[1mALL ${passed} TEST SUITES PASSED SUCCESSFULLY!\x1b[0m`);
    console.log('\x1b[36m============================================================================\x1b[0m\n');
  } else {
    console.error(`\x1b[31m\x1b[1m${failed} TEST SUITE(S) FAILED (${passed} passed).\x1b[0m\n`);
    process.exit(1);
  }
}

main();
