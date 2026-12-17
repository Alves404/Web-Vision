'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { once } = require('events');
const { tryFastPath, matchDomCandidate, analyzeImageAndDom, httpKeepAliveAgent } = require('../src/vision-bridge');
const { validateAction } = require('../src/action-validation');
const { SUPPORTED_IDES } = require('../src/config-store');
const { MCP_PAYLOAD } = require('./setup-mcp');

const next = { id: 'n', tag: 'BUTTON', text: 'Next Step', x: 35, y: 60 };
const submit = { id: 's', tag: 'BUTTON', text: 'Enviar', x: 35, y: 90 };
const options = [
  { id: 'item1', tag: 'INPUT', type: 'radio', text: 'A) Red', x: 20, y: 20 },
  { id: 'item10', tag: 'INPUT', type: 'radio', text: 'B) Blue', x: 20, y: 48 }
];

module.exports = async function hybridTests(runTest, runProcess) {
  await runTest('Codex project configuration and IDE prompt preserve foreground MCP settings', () => {
    assert(SUPPORTED_IDES.includes('codex'));
    const file = path.join(__dirname, '..', '.codex', 'config.toml');
    const config = fs.readFileSync(file, 'utf8');
    assert(config.includes('[mcp_servers.chrome-devtools]'));
    const args = JSON.parse(config.match(/^args = (.+)$/m)[1]);
    assert.deepEqual(args, MCP_PAYLOAD.mcpServers['chrome-devtools'].args);
    const result = runProcess(process.execPath, [path.join(__dirname, 'setup-mcp.js'), '--codex'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.readFileSync(file, 'utf8'), config);
    const prompt = runProcess(process.execPath, [path.join(__dirname, '../bin/web-vision.js'), '--ide'], { encoding: 'utf8' });
    assert.match(prompt.stdout, /Codex/);
  });

  await runTest('Navigation intent and conflicting model fields fail closed', () => {
    assert.equal(tryFastPath('Próximo', [submit, next]), next);
    assert.equal(tryFastPath('Submit', [next, submit]), submit);
    assert.equal(tryFastPath('Do not submit', [submit]), null);
    assert.equal(tryFastPath('Next', [{ ...next, disabled: true }, submit]), null);
    assert.equal(tryFastPath('Next', [next, next]), null);
    assert.equal(validateAction('ID: s', [submit], 'Next').target, null);
    assert.equal(matchDomCandidate('ID: item10', options), options[1]);
    assert.equal(matchDomCandidate('ID: item1 | Choice: B', options), null);
    assert.equal(matchDomCandidate('ID: item1 | Action: click(20,48)', options), null);
    assert.equal(matchDomCandidate('ABSTAIN', options), null);
    assert.equal(matchDomCandidate('No match', options), null);
    assert.equal(matchDomCandidate('click(90,90)', options), null);
    assert.equal(matchDomCandidate('ID: item1', [options[0], options[0]]), null);
  });

  await runTest('DOM-only CLI, local HTTP inference, regional offsets and cache invalidation', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wv-hybrid-'));
    const dom = path.join(dir, 'dom.json');
    const img = path.join(dir, 'capture.png');
    let calls = 0;
    let response = 'Choice: Blue | ID: item10 | Action: click(20,48)';
    const server = http.createServer((req, res) => {
      calls++;
      req.resume();
      res.end(JSON.stringify({ choices: [{ message: { content: response } }], usage: { completion_tokens: 11 } }));
    });
    try {
      const region = { x: 125, y: 200, width: 220, height: 120 };
      fs.writeFileSync(dom, JSON.stringify({ region, elements: [...options, next] }));
      const cli = runProcess(process.execPath, [path.join(__dirname, '../src/vision-bridge.js'),
        '-', 'Next', '--dom', dom, '--compact'], { encoding: 'utf8' });
      assert.equal(cli.status, 0, cli.stderr);
      const output = JSON.parse(cli.stdout);
      assert.equal(output.recommendedAction.x, 160);
      assert(!('visionReading' in output));
      const domOnly = await analyzeImageAndDom('-', 'Select', dom);
      assert.equal(domOnly.recommendedAction.action, 'abstain');
      assert.equal(typeof domOnly.elapsedMs, 'number');
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      const config = { host: '127.0.0.1', port: server.address().port, cache: true };
      const run = extra => analyzeImageAndDom(img, 'Select', dom, { ...config, ...extra });
      fs.writeFileSync(img, 'fixture-one');
      const first = await run();
      assert.equal(first.confidence, 'corroborated');
      assert.equal(first.recommendedAction.y, 248);
      assert.equal(first.tokensGenerated, 11);
      assert.equal((await run()).cacheHit, true);
      assert.equal(calls, 1);
      fs.writeFileSync(img, 'fixture-two');
      assert.equal((await run()).cacheHit, false);
      response = 'Choice: A | ID: item10';
      const conflict = await run({ forceVision: true });
      assert.equal(conflict.ok, false);
      assert.equal(conflict.recommendedAction.action, 'abstain');
      assert.equal(calls, 3);
      fs.writeFileSync(dom, JSON.stringify({ region, elements: [{ ...next, x: -1 }] }));
      await assert.rejects(run(), /outside capture region/);
    } finally {
      httpKeepAliveAgent.destroy();
      server.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  await runTest('Browser helpers preserve question metadata and verify native selections without double clicks', async () => {
    const rect = { left: 100, top: 80, width: 100, height: 60, right: 200, bottom: 140 };
    let clicks = 0;
    let lastScrollBehavior = null;
    const item = {
      tagName: 'INPUT', id: 'agree', type: 'checkbox', isConnected: true, checked: false, style: {},
      matches: () => false, closest: () => null, contains: el => el === item,
      getBoundingClientRect: () => rect, getClientRects: () => [rect],
      scrollIntoView(opts) { lastScrollBehavior = opts?.behavior || null; },
      getAttribute: key => key === 'type' ? 'checkbox' : null,
      click() { clicks++; this.checked = !this.checked; }
    };
    const root = {
      isConnected: true, getBoundingClientRect: () => rect,
      querySelector: () => ({ innerText: 'Choose a setting', getBoundingClientRect: () => rect }),
      querySelectorAll: () => [item]
    };
    const document = { ...root, elementFromPoint: () => item, getElementById: id => id === item.id ? item : null };
    const window = { innerWidth: 1280, innerHeight: 720, getComputedStyle: () => ({ visibility: 'visible' }) };
    const context = vm.createContext({ window, document, setTimeout, setInterval, clearInterval,
      MutationObserver: class { observe() {} disconnect() {} } });
    for (const name of ['dom-extractor', 'qa-task-runner']) {
      vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8'), context);
    }
    const snapshot = JSON.parse(JSON.stringify(window.extractDOMSnapshot(30, root)));
    assert.equal(snapshot.question, 'Choose a setting');
    assert.equal(snapshot.elements[0].x, 50);
    assert.equal(snapshot.region.y, 80);
    assert.equal(window.highlightAndSelect('stale', 150, 110).ok, false);
    for (let i = 0; i < 2; i++) {
      const result = await window.highlightAndSelect('agree', 150, 110, { verify: true, visualDelayMs: 1 });
      assert.equal(result.verified, true);
    }
    assert.equal(clicks, 1);

    window.location = { href: 'https://example.test/' };
    const button = { ...item, tagName: 'BUTTON', type: 'button', innerText: 'Next', id: 'next',
      click() { clicks++; }, contains: el => el === button };
    const send = { ...button, innerText: 'Submit', id: 'submit', click() { throw new Error('Unexpected submission'); } };
    document.querySelectorAll = selector => selector.startsWith('dialog') ? [] : [send, button];
    document.elementFromPoint = () => button;
    document.getElementById = id => id === 'next' ? button : send;
    const progress = await window.advanceWithVisualFeedback({ verify: true, visualDelayMs: 1 });
    assert.equal(progress.status, 'unverified');
    assert.equal(progress.ok, false);
    assert.equal(clicks, 2);
    document.querySelectorAll = () => [button];
    assert.equal(window.advanceWithVisualFeedback().status, 'confirmation_required');
    assert.equal(clicks, 2);

    const longText = 'A'.repeat(72);
    const ariaBtn = { ...button, id: 'icon-next', innerText: '', getAttribute: k => k === 'aria-label' ? 'Next' : null,
      contains: el => el === ariaBtn };
    const longBtn = { ...button, id: 'long-btn', innerText: longText, contains: el => el === longBtn };
    document.elementFromPoint = () => ariaBtn;
    document.getElementById = id => id === 'icon-next' ? ariaBtn : longBtn;
    const prevResolver = window.resolveElementText;
    window.resolveElementText = undefined;
    const syncAria = window.highlightAndSelect('icon-next', 150, 110, { expectedText: 'Next' });
    assert.equal(syncAria.ok, true);
    assert.equal(lastScrollBehavior, 'auto');
    document.elementFromPoint = () => longBtn;
    assert.equal(window.highlightAndSelect('long-btn', 150, 110, { expectedText: longText }).ok, true);
    window.resolveElementText = prevResolver;
  });
};
