/**
 * Web-Vision Local Bridge (Hybrid & Standalone Token-Saver Engine v2.0)
 *
 * Fuses browser screenshot captures with compact DOM element summaries to execute
 * local, zero-cloud-vision-token inference against the configured local vision
 * server (pinned Moondream 2 Q4_K by default or a hardware-verified custom GGUF).
 *
 * Key Highlights:
 * - Hybrid Mode (Default): Sends ultra-compact ~40-50 token JSON actions to your
 *   primary AI IDE (Antigravity, Codex, Cursor, Claude Code, Windsurf, Copilot), cutting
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
const { createHash } = require('crypto');
const { validateAction, matchDomCandidate, tryFastPath } = require('./action-validation');

// One short-lived entry for embedded callers. Never persist page data to disk.
let lastInference;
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
    return `Goal: ${baseGoal}\nAvailable Options:\n${denseText}\nReturn exact fields: Choice: <label> | ID: <id> | Action: click(x, y). Use capture-relative CSS coordinates. Omit unavailable fields. If uncertain return ABSTAIN.`;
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

    const base64Image = (options.imageBytes || fs.readFileSync(imagePath)).toString('base64');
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
          if (res.statusCode !== 200) return reject(new Error('Vision server HTTP ' + res.statusCode));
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
    const cfg = config || loadConfig();
    const resolved = resolveModelPaths(cfg, rootDir);

    if (!fs.existsSync(cliExe) || !resolved.modelExists || (resolved.isOfficial && !resolved.mmprojExists)) {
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
    const { evaluateHardwareProfile, buildLlamaArgs } = require('./hardware-detector');
    const { safety } = buildLlamaArgs(evaluateHardwareProfile(), {
      config: cfg, modelFile: resolved.modelFile, mmprojFile: resolved.mmprojFile
    });
    if (safety.blocked && !cfg.model.forcedOverride) {
      return reject(new Error('Hardware safety block: ' + safety.reason));
    }
    const { gpuLayers, ctxSize, batchSize, threads } = safety.adjustedParams;
    args.push('-ngl', String(gpuLayers), '-c', String(ctxSize), '-b', String(batchSize), '-t', String(threads));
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
 * Main analysis pipeline fusing screenshot and compact DOM.
 */
async function analyzeImageAndDom(imagePath, userPrompt, domFilePath, options = {}) {
  const start = performance.now();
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

  const region = domParsed?.region;
  if (region && (!['x', 'y', 'width', 'height'].every(k => Number.isSafeInteger(region[k]) && region[k] >= 0)
      || !region.width || !region.height)) throw new Error('Invalid DOM region');
  const toViewport = el => region ? { x: el.x + region.x, y: el.y + region.y } : { x: el.x, y: el.y };
  if (region && (!Array.isArray(domParsed.elements) || domParsed.elements.some(el =>
    !Number.isFinite(el?.x) || !Number.isFinite(el?.y) ||
    el.x < 0 || el.y < 0 || el.x >= region.width || el.y >= region.height
  ))) throw new Error('DOM coordinates outside capture region');
  const capture = region ? 'region' : 'viewport';

  // Navigation can complete before a screenshot is taken.
  const fastCandidate = tryFastPath(userPrompt, domParsed);
  if (fastCandidate && options.forceVision !== true) {
    return {
      ok: true,
      mode: cfg.mode,
      engine: 'dom-fast-path',
      confidence: 'exact',
      elapsedMs: Math.round(performance.now() - start),
      tokensGenerated: 0,
      cloudVisionTokens: 0,
      goal: userPrompt,
      visionReading: `Fast-path matched action button "${fastCandidate.text || fastCandidate.id}"`,
      recommendedAction: {
        action: 'click',
        targetText: fastCandidate.text || fastCandidate.id,
        id: fastCandidate.id || null,
        ...toViewport(fastCandidate),
        fastPaced: true
      }
    };
  }

  if (imagePath === '-' || options.domOnly) {
    return {
      ok: false,
      engine: 'dom-only',
      cloudVisionTokens: 0,
      confidence: 'none',
      elapsedMs: Math.round(performance.now() - start),
      recommendedAction: { action: 'abstain', reason: 'capture_required' }
    };
  }
  const resolvedImg = path.resolve(imagePath);
  if (!fs.existsSync(resolvedImg)) throw new Error('Screenshot not found at path: ' + resolvedImg);

  // 2. Build dense prompt
  const formattedPrompt = buildCombinedPrompt(userPrompt, domParsed || domSummaryText);
  const rootDir = path.resolve(__dirname, '..');

  const imageBytes = fs.readFileSync(resolvedImg);
  const key = options.cache && !options.forceVision
    ? createHash('sha256').update(imageBytes).update(JSON.stringify([
        host, port, cfg.model, userPrompt, domParsed, formattedPrompt, path.extname(resolvedImg)
      ])).digest('hex')
    : null;
  const cacheHit = !!key && key === lastInference?.key && performance.now() < lastInference.expires;
  let result;
  if (cacheHit) {
    result = { engine: 'memory-cache', response: lastInference.response, tokensGenerated: 0, promptTokensLocal: 0 };
  } else {
    try {
      result = await queryRunningServer(resolvedImg, formattedPrompt, { ...options, imageBytes, config: cfg, host, port });
    } catch (serverErr) {
      try {
        result = await queryDirectCli(resolvedImg, formattedPrompt, rootDir, cfg);
      } catch (cliErr) {
        throw new Error('Local inference failed. Check npm run start:auto. HTTP: ' + serverErr.message +
          ' CLI: ' + cliErr.message);
      }
    }
  }

  const { target: matched, confidence, reason, evidence } = validateAction(result.response, domParsed, userPrompt);
  if (!cacheHit) {
    lastInference = key && matched && confidence === 'corroborated'
      ? { key, response: result.response, expires: performance.now() + 10000 }
      : null;
  }

  return {
    ok: Boolean(matched),
    confidence, evidence, capture, cacheHit,
    mode: cfg.mode,
    model: cfg.model.name,
    engine: result.engine,
    cloudVisionTokens: 0,
    elapsedMs: Math.round(performance.now() - start),
    promptTokensLocal: result.promptTokensLocal,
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
          ...toViewport(matched)
        }
      : {
          action: 'abstain', reason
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
  -                 Use instead of the screenshot for a DOM-only navigation probe
  --dom <path>      Path to compact DOM elements JSON file
  --port <number>   Port of running local vision server (default: from config or 5001)
  --host <string>   Host of running local vision server (default: 127.0.0.1)
  --compact         Print only the decision, source and elapsed time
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
  let compact = false;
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
    } else if (args[i] === '--compact') {
      compact = true;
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
      if (compact) {
        const { ok, engine, confidence, elapsedMs, recommendedAction } = output;
        console.log(JSON.stringify({ ok, engine, confidence, elapsedMs, recommendedAction }));
      } else {
        console.log(JSON.stringify(output, null, 2));
      }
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
