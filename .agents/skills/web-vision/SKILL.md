---
name: web-vision
description: Autonomous local vision QA and browser task automation using Chrome DevTools MCP and Moondream 2 local server. Use when testing web portals, answering questionnaires/quizzes, or automating browser workflows without cloud image token costs.
---

# Web-Vision Skill Protocol (Live Foreground Browser Execution)

## Mandatory Instructions for Antigravity IDE / CLI

1. **Zero Headless / Zero Background Mandate**:
   - **NEVER** run browser tasks in headless mode, hidden background tabs, or terminal-only HTTP/curl scrapers.
   - The user MUST watch the entire browser activity happening live on their monitor.

2. **Server Verification**:
   - Ensure the local Moondream 2 vision server is active at `http://127.0.0.1:5001`.
   - If not running, start it in the background via `npm run start:auto` inside the `Web-Vision` directory.

3. **Foreground Browser Navigation & Active Tab Focus**:
   - Call `new_page({ url: "<target_url>", background: false })` to open the target activity in a visible foreground tab.
   - **IMMEDIATELY** call `select_page({ pageId: <newPageId>, bringToFront: true })` to force the browser window and tab to the front of the user's screen.
   - Call `resize_page({ pageId: <newPageId>, width: 1280, height: 720 })` to standardize viewport coordinates.
   - Inject the live visual helper functions into the active tab via `evaluate_script({ pageId: <newPageId>, sourcePath: "<path_to_Web-Vision>/src/qa-task-runner.js", format: "script" })` and `evaluate_script({ pageId: <newPageId>, sourcePath: "<path_to_Web-Vision>/src/dom-extractor.js", format: "script" })`.

4. **Step Execution Loop (Per Question / Step)**:
   - Capture viewport locally using `take_screenshot({ pageId: <newPageId>, filePath: "./captura_atual.png" })`.
   - Extract compact interactive elements using `evaluate_script({ pageId: <newPageId>, function: "() => window.extractCompactDOM ? window.extractCompactDOM(30) : []" })` and save to `./dom_atual.json`.
   - Run local zero-token visual inference: `node src/vision-bridge.js "./captura_atual.png" "<goal>" --dom "./dom_atual.json"`.
   - Visually highlight and physically click the target choice on-screen (without floating HUD overlays) using `evaluate_script`:
     `() => window.highlightAndSelect("<id>", <x>, <y>, { visualDelayMs: 250, highlightColor: "#10b981" })`.
   - Advance to the next step using `evaluate_script`:
     `() => window.advanceWithVisualFeedback({ visualDelayMs: 200 })`.

5. **Strict Output Directive (Anti-Gabarito)**:
   - **NEVER** write answer keys or dump full answers into the chat transcript.
   - Output only concise single-line progress logs per question (e.g., `[OK] Questão 1 respondida na tela (Opção B). Avançando...`).
