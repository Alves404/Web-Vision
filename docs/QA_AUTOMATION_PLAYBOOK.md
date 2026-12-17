# QA Automation Playbook: Hybrid Visual Web Testing & Form Automation

## 1. Overview

Automated end-to-end (E2E) web testing frequently breaks when confronted with:
* Dynamic CSS utility hashes (Tailwind, CSS Modules, styled-components) that invalidate brittle XPath/CSS selectors.
* Multi-step enterprise wizards, assessments, and onboarding portals whose DOM mutates asynchronously.
* Canvas widgets, custom shadow/ARIA controls, or radio/checkbox inputs whose visible text lives in sibling elements.

Web-Vision solves this by combining **Chrome DevTools MCP** (foreground browser control) with **Moondream 2 (`Q4_K_M`) local visual inference** and **semantic DOM fusion**.

---

## 2. Hybrid Mode vs. Standalone Mode Efficiency

See [`docs/BENCHMARKS.md`](BENCHMARKS.md) for the complete reproducible proof (`npm run benchmark`):

| Metric | Cloud VLM + Raw DOM Agent | Web-Vision Hybrid Mode | Web-Vision Standalone Mode |
| :--- | :--- | :--- | :--- |
| **Cloud Vision Tokens / Screen** | ~1,105 – 2,500 tokens | **0 tokens** | **0 tokens** |
| **Cloud Total Tokens (50-Step Run)** | 266,200 tokens | **1,950 tokens (-99.27%)** | **0 tokens (-100.00%)** |
| **Local Inference Latency (Warm)** | 3.0s – 7.0s upload + API | **~0.4s – 0.9s (GPU) / ~1.8s – 11.5s (1–4 CPU threads)** | **~0.4s – 0.9s (GPU)** |
| **Active Local RAM / VRAM** | N/A | **~2.1 – 2.5 GB** | **~2.1 – 2.5 GB** |
| **Data Privacy** | Screenshots sent to 3rd-party cloud | **100% local screen processing** | **100% offline / on-device** |

---

## 3. Core Browser Automation Patterns

### Pattern A: Semantic DOM Extraction & Noise Filtering (`src/dom-extractor.js`)
Inject `src/dom-extractor.js` into the active tab via `evaluate_script` and call `window.extractDOMSnapshot(30)`. It automatically:
1. Binds `<input type="radio">` and `<input type="checkbox">` elements to their true `<label for="...">`, wrapping `<label>`, or sibling text.
2. Strips headers, footers, navigation menus, and cookie banners (`-98.5%` DOM payload reduction).
3. Captures the active question heading (`detectActiveQuestion`) and serializes candidates into an ultra-dense prompt.

### Pattern B: Live Glowing Selection (`window.highlightAndSelect`)
Inject `src/qa-task-runner.js` and invoke `window.highlightAndSelect`:

```javascript
() => window.highlightAndSelect('opt_b', 420, 332, {
  verify: true, visualDelayMs: 400,
  highlightColor: '#10b981'
})
```
Smoothly scrolls the element into view, renders a luminous `#10b981` green outline for the human observer watching the screen, dispatches `input`/`change`/`click` events, and cleans up the outline before the next capture.

### Pattern C: Step Progression & Modal Interception (`window.advanceWithVisualFeedback`)
```javascript
() => window.advanceWithVisualFeedback({ verify: true, visualDelayMs: 400 })
```
By default only a unique Next or Continue button can advance the workflow. Use an explicit intent for submit, finish or confirm. Stop on failed verification. See the [decision contract](CODEX.md#decision-contract).

### Pattern D: Mandatory Foreground Tab Orchestration
1. `new_page({ url: "https://target-portal.example", background: false })`
2. `select_page({ pageId: newPageId, bringToFront: true })`
3. `resize_page({ pageId: newPageId, width: 1280, height: 720 })`

---

## 4. CI & Local Developer Testing Pipeline

```text
[ Visible Chrome DevTools MCP Window ]
          │
          ├──> take_screenshot("./current_capture.png")
          ├──> evaluate_script("() => window.extractDOMSnapshot(30)") -> "./current_dom.json"
          │
[ Local Web-Vision Server (127.0.0.1:5001) ]
          │
          └──> node src/vision-bridge.js -> Compact Action JSON -> Live On-Screen Click
```
