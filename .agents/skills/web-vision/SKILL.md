---
name: web-vision
description: Autonomous local vision QA and browser task automation using Chrome DevTools MCP and Moondream 2 local server. Use when testing web portals, answering questionnaires/quizzes, or automating browser workflows without cloud image token costs.
---

# Web-Vision Skill Protocol

## Instructions for Antigravity IDE

1. **Server Verification**:
   - Ensure the local Moondream 2 vision server is active at `http://127.0.0.1:5001`. If not running, prompt the user or launch via `npm run start:auto`.

2. **Browser Navigation & Tab 2 Focus**:
   - Call `new_page(url)` to open the target activity in a clean, unauthenticated second tab.
   - Call `select_page(tab2Id)` to bring the second tab into active visual focus on the user's screen.
   - Call `resize_page(1280, 720)` to standardize the viewport resolution.

3. **Step Execution Loop**:
   - Capture viewport locally using `take_screenshot(filePath="./captura_atual.png")`.
   - Extract compact interactive elements using `evaluate_script` with `src/dom-extractor.js`.
   - Run local inference: `node src/vision-bridge.js "./captura_atual.png" "<goal>" --dom "./dom_atual.json"`.
   - Select the target choice with smooth scroll and glowing fluorescent green outline using `highlightAndSelect` from `src/qa-task-runner.js`.
   - Advance to the next step using `advanceWithVisualFeedback`.

4. **Strict Output Directive**:
   - Never write answer keys or dump answers into the chat transcript.
   - Output only concise, single-line progress logs per question.
