/**
 * Moondream Vision Bridge (Token-Saver Engine)
 *
 * Fuses browser screenshot captures with compact DOM element summaries to run
 * local, zero-cloud-token visual queries on a self-hosted Moondream 2 instance.
 *
 * Returns clean, ultra-compact action JSON (~50 tokens) for Antigravity, Playwright,
 * Puppeteer, or QA automation engineers.
 *
 * Usage:
 *   node src/vision-bridge.js <screenshot.png> "<goal/question>" [--dom <dom.json>] [--port <5001>]
 */

'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFile } = require('child_process');

const DEFAULT_HOST = process.env.MOONDREAM_HOST || '127.0.0.1';
const DEFAULT_PORT = parseInt(process.env.MOONDREAM_PORT, 10) || 5001;

/**
 * Builds the vision prompt combining user goal with compact DOM labels
 */
function buildCombinedPrompt(userPrompt, domSummaryText) {
  const baseGoal = (
    userPrompt ||
    'Identify main interactive elements, read visible text, and locate target coordinates.'
  ).trim();

  let fullQuestion = baseGoal;
  if (domSummaryText) {
    const truncatedDom = String(domSummaryText).trim().slice(0, 1200);
    fullQuestion += `\n\nInteractive DOM Elements (id/text/x/y):\n${truncatedDom}\n\nBased on image & DOM, return recommended action, target element, and (x, y) coordinates.`;
  }

  return fullQuestion.startsWith('Question:') ? fullQuestion : `Question: ${fullQuestion}`;
}

/**
 * Sends image & prompt to the running llama-server OpenAI-compatible endpoint
 */
function queryRunningServer(imagePath, promptText, options = {}) {
  const host = options.host || DEFAULT_HOST;
  const port = options.port || DEFAULT_PORT;

  return new Promise((resolve, reject) => {
    const ext = path.extname(imagePath).toLowerCase();
    const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
    const base64Image = fs.readFileSync(imagePath).toString('base64');

    const payload = JSON.stringify({
      model: 'moondream2',
      temperature: 0.1,
      max_tokens: 220,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: `data:${mime};base64,${base64Image}`
              }
            },
            {
              type: 'text',
              text: promptText
            }
          ]
        }
      ]
    });

    const req = http.request(
      {
        hostname: host,
        port: port,
        path: '/v1/chat/completions',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        },
        timeout: 6000
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            const answer =
              parsed.choices &&
              parsed.choices[0] &&
              parsed.choices[0].message &&
              parsed.choices[0].message.content
                ? parsed.choices[0].message.content.trim()
                : body;
            resolve({ engine: 'vulkan-http-server', response: answer });
          } catch (err) {
            resolve({ engine: 'vulkan-http-server', response: body });
          }
        });
      }
    );

    req.on('error', (err) => reject(err));
    req.write(payload);
    req.end();
  });
}

/**
 * Direct fallback via CLI executable if HTTP server is not active
 */
function queryDirectCli(imagePath, promptText, rootDir) {
  return new Promise((resolve, reject) => {
    const cliExe = path.join(rootDir, 'engine', 'llama-mtmd-cli.exe');
    let modelPath = path.join(rootDir, 'models', 'moondream2-q4_k.gguf');
    if (!fs.existsSync(modelPath)) {
      modelPath = path.join(rootDir, 'models', 'moondream2-text-model-f16.gguf');
    }
    const mmprojPath = path.join(rootDir, 'models', 'moondream2-mmproj-f16.gguf');
    const templateFile = path.join(rootDir, 'templates', 'moondream.jinja');

    if (!fs.existsSync(cliExe) || !fs.existsSync(modelPath) || !fs.existsSync(mmprojPath)) {
      return reject(new Error('Local engine binaries or models not found. Please start llama-server or run scripts/download-models.ps1'));
    }

    const args = [
      '-m', modelPath,
      '--mmproj', mmprojPath,
      '-ngl', '99',
      '-c', '2048',
      '--jinja',
      '--chat-template-file', templateFile,
      '--image', imagePath,
      '-p', promptText,
      '-n', '160',
      '--temp', '0.1'
    ];

    execFile(cliExe, args, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        return reject(new Error(stderr || err.message));
      }
      resolve({ engine: 'direct-cli', response: stdout.trim() });
    });
  });
}

/**
 * Correlates vision text outputs with known DOM element bounding boxes
 */
function matchDomCandidate(visionResponse, domElements) {
  if (!Array.isArray(domElements) || domElements.length === 0) {
    return null;
  }
  const lowerVision = String(visionResponse || '').toLowerCase();
  for (const item of domElements) {
    const label = String(item.text || item.aria || item.id || '').toLowerCase().trim();
    if (label && label.length >= 2 && lowerVision.includes(label)) {
      return item;
    }
  }
  return domElements[0] || null;
}

/**
 * Main analysis function
 */
async function analyzeImageAndDom(imagePath, userPrompt, domFilePath, options = {}) {
  const resolvedImg = path.resolve(imagePath);
  if (!fs.existsSync(resolvedImg)) {
    throw new Error(`Screenshot not found at path: ${resolvedImg}`);
  }

  let domSummaryText = '';
  let domParsed = null;

  if (domFilePath && fs.existsSync(path.resolve(domFilePath))) {
    const rawDom = fs.readFileSync(path.resolve(domFilePath), 'utf8');
    domSummaryText = rawDom;
    try {
      domParsed = JSON.parse(rawDom);
    } catch (e) {
      domParsed = null;
    }
  }

  const formattedPrompt = buildCombinedPrompt(userPrompt, domSummaryText);
  const rootDir = path.resolve(__dirname, '..');

  let result;
  try {
    result = await queryRunningServer(resolvedImg, formattedPrompt, options);
  } catch (serverErr) {
    try {
      result = await queryDirectCli(resolvedImg, formattedPrompt, rootDir);
    } catch (cliErr) {
      const port = options.port || DEFAULT_PORT;
      const host = options.host || DEFAULT_HOST;
      throw new Error(
        `[ERRO DE CONEXÃO] O servidor Moondream não está ativo em http://${host}:${port}.\n` +
        `Por favor, inicie o servidor visual antes do teste executando:\n` +
        `  npm run start:auto   (ou execute: scripts\\start-auto.bat)\n` +
        `Detalhes: ${serverErr.message}`
      );
    }
  }

  const matched = matchDomCandidate(result.response, domParsed);

  return {
    ok: true,
    engine: result.engine,
    goal: userPrompt || 'General Visual Inspection',
    visionReading: result.response,
    recommendedAction: matched
      ? {
          action: matched.tag === 'INPUT' ? 'fill_or_click' : 'click',
          targetText: matched.text || matched.aria || matched.id,
          selector: matched.selector || null,
          id: matched.id || null,
          x: matched.x,
          y: matched.y
        }
      : {
          action: 'visual_inspect_or_click',
          note: 'Refer to coordinates and elements described in visionReading'
        }
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length < 1 || args.includes('--help') || args.includes('-h')) {
    console.log(`
Moondream Vision Bridge
Usage:
  node src/vision-bridge.js <screenshot.png> "<goal/question>" [options]

Options:
  --dom <path>     Path to compact DOM elements JSON file
  --port <number>  Port of running llama-server (default: 5001)
  --host <string>  Host of running llama-server (default: 127.0.0.1)
  --help           Show this help message
`);
    process.exit(args.includes('--help') ? 0 : 1);
  }

  const imgPath = args[0];
  let domFile = null;
  let customPort = DEFAULT_PORT;
  let customHost = DEFAULT_HOST;
  const promptParts = [];

  for (let i = 1; i < args.length; i += 1) {
    if (args[i] === '--dom' && i + 1 < args.length) {
      domFile = args[i + 1];
      i += 1;
    } else if (args[i] === '--port' && i + 1 < args.length) {
      customPort = parseInt(args[i + 1], 10);
      i += 1;
    } else if (args[i] === '--host' && i + 1 < args.length) {
      customHost = args[i + 1];
      i += 1;
    } else {
      promptParts.push(args[i]);
    }
  }

  analyzeImageAndDom(imgPath, promptParts.join(' '), domFile, { port: customPort, host: customHost })
    .then((output) => {
      console.log(JSON.stringify(output, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ ok: false, error: err.message }));
      process.exit(1);
    });
}

module.exports = {
  analyzeImageAndDom,
  queryRunningServer,
  buildCombinedPrompt,
  matchDomCandidate
};
