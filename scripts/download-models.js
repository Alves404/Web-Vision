/**
 * Pinned Official Moondream 2 Q4_K Cross-Platform Downloader (Linux, macOS, Windows)
 *
 * Installs the exact validated low-hardware vision stack:
 * - Text Model:       models/moondream2-q4_k.gguf (~877 MB, corono1/moondream2-2b-q4_k_m-gguf)
 * - Vision Projector: models/moondream2-mmproj-f16.gguf (~868 MB, moondream/moondream2-gguf)
 * - Chat Template:    templates/moondream.jinja
 *
 * Verifies host hardware compatibility before downloading. For custom local models
 * (via link or local directory), launch the interactive panel with `npm start` -> `/model`.
 */

'use strict';

const { OFFICIAL_MODEL } = require('../src/config-store');
const { evaluateHardwareProfile } = require('../src/hardware-detector');
const { assessModelCompatibility, installOfficialMoondream } = require('../src/model-manager');

async function runModelDownload(args = []) {
  const forceDownload = args.includes('--force-download');
  const forceHardware = args.includes('--force');

  console.log('\x1b[36m============================================================================\x1b[0m');
  console.log('\x1b[36m  WEB-VISION v2.0 — PINNED OFFICIAL MOONDREAM 2 Q4_K DOWNLOADER\x1b[0m');
  console.log('\x1b[36m============================================================================\x1b[0m');
  console.log(`  Text Model:       models/${OFFICIAL_MODEL.textFilename} (~877 MB)`);
  console.log(`  Vision Projector: models/${OFFICIAL_MODEL.mmprojFilename} (~868 MB)`);
  console.log(`  Chat Template:    ${OFFICIAL_MODEL.templateRelPath}\n`);

  const hw = evaluateHardwareProfile();
  const safety = assessModelCompatibility(
    OFFICIAL_MODEL.approxTextBytes,
    OFFICIAL_MODEL.approxMmprojBytes,
    hw
  );

  console.log(`  [*] Hardware Safety Verdict: ${safety.badge}`);
  console.log(`      ${safety.reason}\n`);

  if (safety.blocked && !forceHardware) {
    console.error(
      '\x1b[31m[HARDWARE SAFETY BLOCK] Your system has critically low available memory (< 3.5 GB total RAM).\x1b[0m'
    );
    console.error('Pass --force if you intentionally want to download and configure anyway.\n');
    process.exit(2);
  }

  await installOfficialMoondream({
    forceDownload,
    forcedOverride: forceHardware
  });

  console.log('\n\x1b[32m============================================================================\x1b[0m');
  console.log('\x1b[32m  Official Moondream 2 Q4_K vision stack is ready!\x1b[0m');
  console.log('\x1b[32m  Launch the interactive panel with: npm start  (or npm run start:auto)\x1b[0m');
  console.log('\x1b[32m============================================================================\x1b[0m\n');
}

if (require.main === module) {
  runModelDownload(process.argv.slice(2)).catch((err) => {
    console.error(`\x1b[31m[ERROR] Model download failed: ${err.message}\x1b[0m`);
    process.exit(1);
  });
}

module.exports = { runModelDownload };
