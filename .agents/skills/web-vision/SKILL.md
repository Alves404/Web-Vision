---
name: web-vision
description: Autonomous local vision QA and hybrid browser automation using Chrome DevTools MCP and Web-Vision's local vision server (Moondream 2 Q4_K or validated custom GGUF). Use when testing web portals, automating multi-step forms, or running visual browser workflows with up to 99% cloud token savings.
---

# Web-Vision Skill Protocol (Live Foreground Browser Execution)

## Mandatory Instructions for AI Coding Assistants (Hybrid Mode)

1. **Zero Headless / Zero Background Mandate**:
   - **NEVER** run browser tasks in headless mode, hidden background tabs, or terminal-only HTTP/curl scrapers.
   - The user MUST watch the entire browser activity happening live on their monitor.

2. **Environment & Server Verification**:
   - Check `config/web-vision.json` (or run `npm run doctor`) to confirm Hybrid Mode, active model (default pinned `moondream2-q4_k.gguf` + `moondream2-mmproj-f16.gguf`), and hardware safety status.
   - Ensure the local vision server is active at `http://127.0.0.1:5001` (or configured host/port).
   - If not running, launch it via `npm run start:auto` (or via `/start` in `npm start`) inside the `Web-Vision` directory.

3. **Foreground Browser Navigation & Active Tab Focus**:
   - Call `new_page({ url: "<target_url>", background: false })` to open the target activity in a visible foreground tab.
   - **IMMEDIATELY** call `select_page({ pageId: <newPageId>, bringToFront: true })` to force the browser window and tab to the front of the user's screen.
   - Call `resize_page({ pageId: <newPageId>, width: 1280, height: 720 })` to standardize viewport coordinates.
   - Inject the live visual helper functions into the active tab via `evaluate_script({ pageId: <newPageId>, sourcePath: "<path_to_Web-Vision>/src/qa-task-runner.js", format: "script" })` and `evaluate_script({ pageId: <newPageId>, sourcePath: "<path_to_Web-Vision>/src/dom-extractor.js", format: "script" })`.

4. **Step Execution Loop (Per Step)**:
   - Capture viewport locally using `take_screenshot({ pageId: <newPageId>, filePath: "./current_capture.png" })`.
   - Extract compact interactive elements using `evaluate_script({ pageId: <newPageId>, function: "() => window.extractCompactDOM ? window.extractCompactDOM(30) : []" })` and save to `./current_dom.json`.
   - Run local zero-cloud-vision-token inference: `node src/vision-bridge.js "./current_capture.png" "<goal>" --dom "./current_dom.json"`.
   - Visually highlight and physically click the target choice on-screen (without floating HUD overlays) using `evaluate_script`:
     `() => window.highlightAndSelect("<id>", <x>, <y>, { visualDelayMs: 250, highlightColor: "#10b981" })`.
   - Advance to the next step using `evaluate_script`:
     `() => window.advanceWithVisualFeedback({ visualDelayMs: 200 })`.

5. **Strict Output Directive (Action-First)**:
   - **NEVER** write answer keys or dump full answers into the chat transcript.
   - Output only concise single-line progress logs per step (e.g., `[OK] Step 1 completed on screen (Option B). Advancing...`).
