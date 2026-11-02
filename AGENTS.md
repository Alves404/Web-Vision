# Web-Vision Autonomous Agent Rules (Antigravity IDE)

When executing browser QA, questionnaire solving, or visual web automation tasks in this repository:

1. **Mandatory Foreground Browser Execution (Never Background / Never Headless):**
   - **NEVER** execute tasks in headless mode, hidden background tabs, or terminal-only HTTP/curl scrapers.
   - Open target URLs in a visible foreground tab using `new_page({ url: "<target_url>", background: false })`.
   - **IMMEDIATELY** bring the new tab and browser window to the front of the user's monitor using `select_page({ pageId: <newPageId>, bringToFront: true })`.
   - Standardize viewport coordinates using `resize_page({ pageId: <newPageId>, width: 1280, height: 720 })`.
   - Inject `src/qa-task-runner.js` and `src/dom-extractor.js` into the active tab via `evaluate_script({ pageId: <newPageId>, sourcePath: "...", format: "script" })`.

2. **Local Vision Inference Mandate (Zero Cloud Tokens):**
   - Always query the local Moondream 2 vision server listening at `127.0.0.1:5001` via `node src/vision-bridge.js`.
   - Never upload full-resolution screenshots directly into the cloud chat context.

3. **Strict Anti-Chat-Answer Directive (No Text Gabarito):**
   - Do **NOT** list, dump, or write quiz answers into the chat transcript.
   - Act as an active QA automation pilot: physically interact with page elements live on the user's screen via the Chrome DevTools MCP.

4. **Live Human-Visible Answering:**
   - Use `window.highlightAndSelect` from `src/qa-task-runner.js` to smoothly scroll to questions, highlight selected choices with a glowing green outline (`#10b981`), and click with human-visible pacing (350–500ms).
   - Use `window.advanceWithVisualFeedback` to transition between questions and confirm modal dialogs.
   - Emit concise single-line progress updates in chat (e.g., `[OK] Questão 1 respondida na tela com Opção B. Avançando...`).
