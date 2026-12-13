/**
 * Web-Vision Local Bridge (Hybrid & Standalone Token-Saver Engine v2.0)
 *
 * Fuses browser screenshot captures with compact DOM element summaries to execute
 * local, zero-cloud-vision-token inference against the configured local vision
 * server (pinned Moondream 2 Q4_K by default or a hardware-verified custom GGUF).
 *
 * Key Highlights:
 * - Hybrid Mode (Default): Sends ultra-compact ~40-50 token JSON actions to your
 *   primary AI IDE (Antigravity, Cursor, Claude Code, Windsurf, Copilot), cutting
 *   cloud token consumption by up to 99%.
 * - Standalone Mode: Runs 100% locally with 0 external cloud tokens.
 * - Cross-platform (Linux, macOS, Windows) with HTTP Keep-Alive pooling.
 *
 * Usage:
 *   node src/vision-bridge.js <screenshot.jpg|png> "<goal/question>" [--dom <dom.json>] [--port <5001>]
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFile } = require('child_process');

const { loadConfig, resolveModelPaths } = require('./config-store');

// Global HTTP Keep-Alive agent to eliminate TCP handshake latency on sequential calls
const httpKeepAliveAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 4,
  timeout: 10000
});

/**
 * Resolves effective server host & port from options, env vars, or config/web-vision.json.
 */
function resolveEndpointConfig(options = {}) {
  const cfg = options.config || loadConfig();
  const host =
    options.host ||
    process.env.WEB_VISION_HOST ||
    process.env.MOONDREAM_HOST ||
    cfg.server.host ||
    '127.0.0.1';
  const port =
    parseInt(options.port || process.env.WEB_VISION_PORT || process.env.MOONDREAM_PORT, 10) ||
    cfg.server.port ||
    5001;
  return { cfg, host, port };
}

/**
 * Builds an ultra-compact vision prompt combining user goal with dense DOM notation.
 */
function buildCombinedPrompt(userPrompt, domData) {
  const baseGoal = (userPrompt || 'Identify target choice or action button.')
    .replace(/\s+/g, ' ')
    .trim();

  let denseText = '';

  if (typeof domData === 'string' && domData.trim().length > 0) {
    try {
      const parsed = JSON.parse(domData);
      denseText = formatDenseDOMSummary(parsed);
    } catch (e) {
      denseText = domData.slice(0, 900);
    }
  } else if (domData && typeof domData === 'object') {
    denseText = formatDenseDOMSummary(domData);
  }

  if (denseText) {
    return `Goal: ${baseGoal}\nAvailable Options:\n${denseText}\nIdentify the best choice and return: Choice: <label> | ID: <id> | Action: click(x, y)`;
  }

  return `Goal: ${baseGoal}\nIdentify the target button or choice and return: Action: click(x, y)`;
}

/**
 * Formats DOM elements array or object into a single compact text block.
 */
function formatDenseDOMSummary(domData) {
  if (!domData) return '';

  if (domData.dense && typeof domData.dense === 'string') {
    return domData.dense.slice(0, 900);
  }

  const elements = Array.isArray(domData)
    ? domData
    : Array.isArray(domData.elements)
    ? domData.elements
    : [];
  if (elements.length === 0) return '';

  const lines = [];
  if (domData.question) {
    lines.push(`Q: "${String(domData.question).slice(0, 120)}"`);
  }

  for (let i = 0; i < Math.min(elements.length, 20); i += 1) {
    const el = elements[i];
    const type = (el.type || '').toLowerCase();
    const tag = (el.tag || '').toUpperCase();
    let prefix = `[${el.idx !== undefined ? el.idx : i}]`;
    if (type === 'radio') prefix = `(R${i})`;
    else if (type === 'checkbox') prefix = `[C${i}]`;
    else if (tag === 'BUTTON' || /submit|button/i.test(type)) prefix = '[BTN]';

    const label = (el.text || el.id || '').replace(/["\n\r]/g, ' ').trim().slice(0, 45);
    const idStr = el.id ? `id:${el.id}, ` : '';
    lines.push(`${prefix} "${label}" (${idStr}x:${el.x}, y:${el.y})`);
  }

  return lines.join('\n');
}

/**
 * Sends image & prompt to the running llama-server OpenAI-compatible endpoint
 * with keep-alive, lean generation budget, and greedy decoding for sub-second speed.
 */
function queryRunningServer(imagePath, promptText, options = {}) {
  const { cfg, host, port } = resolveEndpointConfig(options);
  const timeoutMs = options.timeoutMs || 12000;

  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const ext = path.extname(imagePath).toLowerCase();
    const mime =
      ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.webp'
        ? 'image/webp'
        : 'image/png';

    const base64Image = fs.readFileSync(imagePath).toString('base64');
    const imageSizeKb = (Buffer.byteLength(base64Image, 'utf8') / 1024).toFixed(1);

    const payload = JSON.stringify({
      model: cfg.model.source === 'official-moondream2' ? 'moondream2' : cfg.model.name,
      temperature: 0.0,
      max_tokens: 75,
      stop: ['\n\n', 'Question:', 'User:', 'Assistant:', '\n['],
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
        port,
        path: '/v1/chat/completions',
        method: 'POST',
        agent: httpKeepAliveAgent,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        },
        timeout: timeoutMs
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          const elapsedMs = Date.now() - startTime;
          try {
            const parsed = JSON.parse(body);
            const answer =
              parsed.choices &&
              parsed.choices[0] &&
              parsed.choices[0].message &&
              parsed.choices[0].message.content
                ? parsed.choices[0].message.content.trim()
                : body;
            resolve({
              engine: 'local-http-server',
              response: answer,
              elapsedMs,
              imageSizeKb,
              tokensGenerated: parsed.usage ? parsed.usage.completion_tokens : undefined,
              promptTokensLocal: parsed.usage ? parsed.usage.prompt_tokens : undefined
            });
          } catch (err) {
            resolve({
              engine: 'local-http-server',
              response: body,
              elapsedMs,
              imageSizeKb
            });
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Local server request timed out after ${timeoutMs}ms`));
    });
    req.on('error', (err) => reject(err));
    req.write(payload);
    req.end();
  });
}

/**
 * Direct cross-platform CLI fallback if the HTTP server is not running.
 */
function queryDirectCli(imagePath, promptText, rootDir, config = null) {
  return new Promise((resolve, reject) => {
    const isWin = os.platform() === 'win32';
    const cliName = isWin ? 'llama-mtmd-cli.exe' : 'llama-mtmd-cli';
    const cliExe = path.join(rootDir, 'engine', cliName);
    const resolved = resolveModelPaths(config || loadConfig(), rootDir);

    if (!fs.existsSync(cliExe) || !resolved.modelExists) {
      return reject(
        new Error(
          'Local engine binary or model weights not found. Run "npm start" (/setup) or "npm run setup:all".'
        )
      );
    }

    const args = ['-m', resolved.modelFile];
    if (resolved.mmprojExists) {
      args.push('--mmproj', resolved.mmprojFile);
    }
    args.push('-ngl', '99', '-c', '2048');
    if (resolved.chatTemplateExists) {
      args.push('--jinja', '--chat-template-file', resolved.chatTemplateFile);
    }
    args.push('--image', imagePath, '-p', promptText, '-n', '75', '--temp', '0.0');

    execFile(cliExe, args, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        return reject(new Error(stderr || err.message));
      }
      resolve({ engine: 'direct-cli', response: stdout.trim() });
    });
  });
}

/**
 * Multi-layer intelligent matcher that correlates model output to DOM elements:
 * 1. Element ID matching (e.g. id: "opt_2")
 * 2. Letter matching (e.g. "B", "Option B" -> matches element with "B)" or idx: 1)
 * 3. Text containment matching
 * 4. Spatial coordinate proximity (x, y)
 */
function matchDomCandidate(visionResponse, domElements) {
  if (!domElements) return null;

  const elements = Array.isArray(domElements)
    ? domElements
    : Array.isArray(domElements.elements)
    ? domElements.elements
    : [];

  if (elements.length === 0) return null;

  const rawVision = String(visionResponse || '').trim();
  const lowerVision = rawVision.toLowerCase();

  // 1. Match by Element ID
  for (const item of elements) {
    if (item.id && item.id.length >= 3 && lowerVision.includes(item.id.toLowerCase())) {
      return item;
    }
  }

  // 2. Match by Explicit Option Letter
  const letterPatterns = [
    /\b(?:option|choice|answer|alternativa|op[cç][aã]o|letra|resposta)\s*(?:is|é|e|:)?\s*\(?([A-E])\)?\b/i,
    /\(([A-E])\)/i,
    /\b([A-E])[).\-]/i,
    /\b(?:choice|option|is)\s+([A-E])\b/i,
    /\b([A-E])\s*$/i
  ];

  let targetLetter = null;
  for (const pat of letterPatterns) {
    const m = rawVision.match(pat);
    if (m && m[1]) {
      targetLetter = m[1].toUpperCase();
      break;
    }
  }

  if (targetLetter) {
    const letterIdx = targetLetter.charCodeAt(0) - 65;

    for (const item of elements) {
      const txt = String(item.text || '').trim();
      const prefixRegex = new RegExp(`^\\(?${targetLetter}[).\\-\\s]`, 'i');
      if (prefixRegex.test(txt)) {
        return item;
      }
    }

    const radios = elements.filter((el) => (el.type || '').toLowerCase() === 'radio');
    if (radios.length > letterIdx && radios[letterIdx]) {
      return radios[letterIdx];
    }
  }

  // 3. Match by Text Containment
  let bestMatch = null;
  let bestMatchLen = 0;

  for (const item of elements) {
    const rawLabel = String(item.text || item.aria || '').toLowerCase().trim();
    const strippedLabel = rawLabel.replace(/^[a-e][).:\-\s]+/, '').trim();
    const candidateLabels = [rawLabel];
    if (strippedLabel.length >= 3 && strippedLabel !== rawLabel) {
      candidateLabels.push(strippedLabel);
    }

    for (const label of candidateLabels) {
      if (label && label.length >= 3 && lowerVision.includes(label)) {
        if (label.length > bestMatchLen) {
          bestMatch = item;
          bestMatchLen = label.length;
        }
      }
    }
  }
  if (bestMatch) return bestMatch;

  // 4. Match by Coordinate Proximity
  const coordMatch = rawVision.match(/(?:x:?|click\()?\s*(\d{2,4})\s*[,;x]\s*(?:y:?)?\s*(\d{2,4})/i);
  if (coordMatch) {
    const targetX = parseInt(coordMatch[1], 10);
    const targetY = parseInt(coordMatch[2], 10);

    let closest = null;
    let minDistance = Infinity;

    for (const item of elements) {
      if (typeof item.x === 'number' && typeof item.y === 'number') {
        const dx = item.x - targetX;
        const dy = item.y - targetY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < minDistance && dist < 120) {
          minDistance = dist;
          closest = item;
        }
      }
    }
    if (closest) return closest;
  }

  return elements[0] || null;
}

/**
 * Fast-path check: returns candidate in <5ms when goal unambiguously targets navigation buttons.
 */
function tryFastPath(userPrompt, domElements) {
  if (!userPrompt || !domElements) return null;

  const elements = Array.isArray(domElements)
    ? domElements
    : Array.isArray(domElements.elements)
    ? domElements.elements
    : [];

  const lower = userPrompt.toLowerCase().trim();
  const isAdvanceGoal = /next|continue|submit|finish|advance|avançar|proximo|próximo|enviar|finalizar/i.test(lower);

  if (isAdvanceGoal) {
    const btn = elements.find((el) => {
      const t = String(el.text || el.id || '').toLowerCase();
      const isBtn = el.tag === 'BUTTON' || /button|submit/i.test(el.type || '');
      return isBtn && /next|continue|submit|finish|advance|avançar|proximo|próximo|enviar|finalizar/i.test(t);
    });
    if (btn) return btn;
  }

  return null;
}

/**
 * Main analysis pipeline fusing screenshot and compact DOM.
 */
async function analyzeImageAndDom(imagePath, userPrompt, domFilePath, options = {}) {
  const resolvedImg = path.resolve(imagePath);
  if (!fs.existsSync(resolvedImg)) {
    throw new Error(`Screenshot not found at path: ${resolvedImg}`);
  }

  const { cfg, host, port } = resolveEndpointConfig(options);

  let domSummaryText = '';
  let domParsed = null;

  if (domFilePath && fs.existsSync(path.resolve(domFilePath))) {
    const rawDom = fs.readFileSync(path.resolve(domFilePath), 'utf8');
    domSummaryText = rawDom;
    try {
      domParsed = JSON.parse(rawDom);
    } catch (e) {
      domParsed = rawDom;
    }
  }

  // 1. Check Fast-Path Heuristic (< 5ms, 0 tokens)
  const fastCandidate = tryFastPath(userPrompt, domParsed);
  if (fastCandidate && options.forceVision !== true) {
    return {
      ok: true,
      mode: cfg.mode,
      engine: 'dom-fast-path',
      cloudVisionTokens: 0,
      goal: userPrompt,
      visionReading: `Fast-path matched action button "${fastCandidate.text || fastCandidate.id}"`,
      recommendedAction: {
        action: 'click',
        targetText: fastCandidate.text || fastCandidate.id,
        id: fastCandidate.id || null,
        x: fastCandidate.x,
        y: fastCandidate.y,
        fastPaced: true
      }
    };
  }

  // 2. Build dense prompt
  const formattedPrompt = buildCombinedPrompt(userPrompt, domParsed || domSummaryText);
  const rootDir = path.resolve(__dirname, '..');

  // 3. Query local visual model
  let result;
  try {
    result = await queryRunningServer(resolvedImg, formattedPrompt, { ...options, config: cfg, host, port });
  } catch (serverErr) {
    try {
      result = await queryDirectCli(resolvedImg, formattedPrompt, rootDir, cfg);
    } catch (cliErr) {
      throw new Error(
        `[CONNECTION ERROR] Local Web-Vision server is not active at http://${host}:${port}.\n` +
          `Start the local vision engine before running automation:\n` +
          `  npm start            (interactive panel -> /start)\n` +
          `  npm run start:auto   (direct adaptive hardware launch)\n` +
          `Details: ${serverErr.message}`
      );
    }
  }

  // 4. Correlate visual reasoning with exact DOM coordinates
  const matched = matchDomCandidate(result.response, domParsed);

  return {
    ok: true,
    mode: cfg.mode,
    model: cfg.model.name,
    engine: result.engine,
    cloudVisionTokens: 0,
    elapsedMs: result.elapsedMs,
    imageSizeKb: result.imageSizeKb,
    tokensGenerated: result.tokensGenerated,
    goal: userPrompt || 'General Visual Inspection',
    visionReading: result.response,
    recommendedAction: matched
      ? {
          action:
            matched.tag === 'INPUT' && !/radio|checkbox|submit|button/i.test(matched.type || '')
              ? 'fill'
              : 'click',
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
Web-Vision Local Bridge v2.0 (Hybrid & Standalone Token-Saver)
Usage:
  node src/vision-bridge.js <screenshot.jpg|png> "<goal/question>" [options]

Options:
  --dom <path>      Path to compact DOM elements JSON file
  --port <number>   Port of running local vision server (default: from config or 5001)
  --host <string>   Host of running local vision server (default: 127.0.0.1)
  --force-vision    Bypass DOM fast-path heuristic and force local VLM query
  --help            Show this help message
`);
    process.exit(args.includes('--help') || args.includes('-h') ? 0 : 1);
  }

  const imgPath = args[0];
  let domFile = null;
  let customPort = null;
  let customHost = null;
  let forceVision = false;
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
    } else if (args[i] === '--force-vision') {
      forceVision = true;
    } else {
      promptParts.push(args[i]);
    }
  }

  analyzeImageAndDom(imgPath, promptParts.join(' '), domFile, {
    port: customPort,
    host: customHost,
    forceVision
  })
    .then((output) => {
      console.log(JSON.stringify(output, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ ok: false, error: err.message }));
      process.exit(1);
    });
}

module.exports = {
  resolveEndpointConfig,
  analyzeImageAndDom,
  queryRunningServer,
  buildCombinedPrompt,
  formatDenseDOMSummary,
  matchDomCandidate,
  tryFastPath,
  httpKeepAliveAgent
};
