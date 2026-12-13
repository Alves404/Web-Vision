# Web-Vision Autonomous Agent & Repository Rules

## A. Live Browser QA & Automation Protocol (Hybrid Extension Mode)

When executing browser QA, form testing, or visual web automation tasks in this repository:

1. **Mandatory Foreground Browser Execution (Never Background / Never Headless):**
   - **NEVER** execute tasks in headless mode, hidden background tabs, or terminal-only HTTP/curl scrapers.
   - Open target URLs in a visible foreground tab using `new_page({ url: "<target_url>", background: false })`.
   - **IMMEDIATELY** bring the new tab and browser window to the front of the user's monitor using `select_page({ pageId: <newPageId>, bringToFront: true })`.
   - Standardize viewport coordinates using `resize_page({ pageId: <newPageId>, width: 1280, height: 720 })`.
   - Inject `src/qa-task-runner.js` and `src/dom-extractor.js` into the active tab via `evaluate_script({ pageId: <newPageId>, sourcePath: "...", format: "script" })`.

2. **Local Vision Inference Mandate (Zero Cloud Vision Tokens):**
   - Always query the configured local vision server (default `http://127.0.0.1:5001`, configured in `config/web-vision.json`) via `node src/vision-bridge.js`.
   - Never upload full-resolution screenshots directly into the cloud chat context.

3. **Strict Action-First Directive (No Chat Answer Dumps):**
   - Do **NOT** dump answer lists into the chat transcript instead of interacting with the browser.
   - Act as an active QA automation pilot: physically interact with page elements live on the user's screen via the Chrome DevTools MCP.

4. **Live Human-Visible Interaction:**
   - Use `window.highlightAndSelect` from `src/qa-task-runner.js` to smoothly scroll to elements, highlight selected targets with a glowing green outline (`#10b981`), and click with human-visible pacing (250–500ms).
   - Use `window.advanceWithVisualFeedback` to transition between steps and confirm modal dialogs.
   - Emit concise single-line English progress updates in chat (e.g., `[OK] Step 1 completed on screen (Option B). Advancing...`).

## B. Public Repository Engineering Guardrails

5. **English-Only Public Surface:**
   - All repository documentation, CLI panel UI, error messages, comments, and logs MUST be written in English.

6. **Pinned Default Vision Stack & Hardware Safety:**
   - Keep the official built-in model strictly pinned to `models/moondream2-q4_k.gguf` (`corono1/moondream2-2b-q4_k_m-gguf`), `models/moondream2-mmproj-f16.gguf` (`moondream/moondream2-gguf`), and `templates/moondream.jinja`.
   - Custom local models (via URL or local directory) MUST pass the Hardware Safety Traffic Light (`GREEN` / `YELLOW` / `RED`); never bypass a `RED` hardware block without explicit user `--force` confirmation.

7. **Zero-Dependency Cross-Platform Node.js Standards:**
   - Keep the runtime dependency-free (Node.js 18+ built-in modules only).
   - Never hardcode OS-specific shells (such as `powershell`) inside `package.json` npm scripts; route cross-platform automation through Node.js scripts that support Linux, macOS, and Windows equally.
