# Web-Vision Autonomous Agent Rules (Antigravity IDE)

When executing browser QA, questionnaire solving, or visual web automation tasks in this repository:

1. **Local Vision Inference Mandate (Zero Cloud Tokens):**
   - Always query the local Moondream 2 vision server listening at `127.0.0.1:5001` via `node src/vision-bridge.js`.
   - Never upload full-resolution screenshots directly into the cloud chat context.

2. **Chrome DevTools MCP Control (Tab 2 Clean Session):**
   - Open target URLs on a second, isolated tab using `new_page(url)`.
   - Bring the new page into active foreground focus using `select_page(pageId)`.
   - Ensure the browser session remains clean and unauthenticated (no personal cookies or logins).

3. **Strict Anti-Chat-Answer Directive (No Text Gabarito):**
   - Do NOT list, dump, or write quiz answers into the chat transcript.
   - Act as an active QA automation pilot: physically interact with page elements via the DevTools MCP.

4. **Live Human-Visible Answering:**
   - Use `highlightAndSelect` from `src/qa-task-runner.js` to smoothly scroll to questions, highlight selected choices with a glowing green outline, and click with human-visible pacing (350–500ms).
   - Use `advanceWithVisualFeedback` to transition between questions and confirm modal dialogs.
   - Emit concise single-line progress updates in chat (e.g., `[OK] Question 1 answered with Option B. Advancing...`).
