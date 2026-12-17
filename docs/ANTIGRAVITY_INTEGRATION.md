# AI IDE Integration Protocol: Hybrid Mode (Antigravity IDE, Cursor, Claude Code & MCP)

> [!CAUTION]
> ### MANDATORY GOLDEN RULE: LIVE FOREGROUND BROWSER EXECUTION (NO HEADLESS / NO CHAT ANSWER DUMPS)
> When instructed to test, verify, or complete a **Web Form, Multi-Step Assessment, or Portal QA Workflow**, the AI assistant **MUST NOT** scrape pages in the background or dump static answer keys into the chat transcript.
>
> **THE AGENT ACTS AS A LIVE VISUAL AUTOMATION PILOT:**
> 1. **Zero Headless / Zero Background Tabs:** Never run with `headless: true`, `background: true`, or terminal-only HTTP scrapers (`curl` / `Invoke-WebRequest`). Google Chrome **MUST** open visible and maximized on the user's screen.
> 2. **Mandatory Foreground Window Focus (`bringToFront: true`):** Always open target URLs with `new_page({ url: "...", background: false })` and **immediately** call `select_page({ pageId: <id>, bringToFront: true })` to bring the tab and browser window to the front of the monitor.
> 3. **Zero Cloud Vision Tokens:** Execute all visual reasoning locally via the **Web-Vision Local Server (`127.0.0.1:5001`)** using `node src/vision-bridge.js`. Never upload full-resolution screenshots into cloud LLM context windows.
> 4. **Physical On-Screen Selection:** Highlight and click options live on screen via Chrome DevTools MCP (`evaluate_script` invoking `window.highlightAndSelect` with a glowing `#10b981` green outline).
> 5. **Autonomous Step Progression:** Use explicit intent for submission or confirmation via `window.advanceWithVisualFeedback`.
> 6. **Concise Chat Telemetry:** Emit single-line progress logs per step (e.g., `[OK] Step 1 completed on screen (Option B). Advancing...`).

---

## 1. Hybrid Extension Architecture

In **Hybrid Extension Mode** (the default operating mode configured via `npm start`), Web-Vision pairs your local GPU/CPU vision engine with your primary cloud or IDE coding assistant:

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer / QA Engineer
    participant Agent as Primary AI IDE (Antigravity / Cursor / Claude)
    participant Chrome as Chrome DevTools MCP (Visible Maximized Window)
    participant Bridge as Local Vision Bridge (src/vision-bridge.js)
    participant LocalVLM as Local Moondream 2 Q4_K (127.0.0.1:5001)

    Dev->>Agent: "Execute Web-Vision QA workflow on target URL"
    Agent->>Chrome: new_page({ url: "https://target-portal.example", background: false })
    Agent->>Chrome: select_page({ pageId: 2, bringToFront: true })
    Note over Chrome: Maximized foreground window on user's monitor
    Agent->>Chrome: resize_page(1280, 720) + take_screenshot("./current_capture.png")
    Agent->>Chrome: evaluate_script(window.extractDOMSnapshot(30))
    Chrome-->>Agent: Dense interactive DOM candidates (-98.5% noise)
    Agent->>Bridge: node src/vision-bridge.js ./current_capture.png "<goal>" --dom ./current_dom.json
    Bridge->>LocalVLM: Local HTTP Keep-Alive query (0 cloud tokens)
    LocalVLM-->>Bridge: Matched option & coordinates
    Bridge-->>Agent: Compact JSON Action (~40-50 tokens -> up to 99.4% savings)
    Agent->>Chrome: evaluate_script(window.highlightAndSelect)
    Chrome-->>Dev: Luminous #10b981 green highlight & live click on screen
```

---

## 2. Automatic Chrome DevTools MCP Configuration

Running `npm start` (selecting **Hybrid Mode** in `/setup`) or `npm run setup:mcp` automatically writes `mcp_config.json` and `.mcp.json` in the workspace root and syncs the global `web-vision` skill (`~/.agents/skills/web-vision/SKILL.md`):

```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": [
        "-y",
        "chrome-devtools-mcp@latest",
        "--headless=false",
        "--chrome-arg=--start-maximized"
      ]
    }
  }
}
```

### Supported AI Coding IDEs & CLIs
* **Google Antigravity IDE & `agy` CLI:** Auto-discovers `mcp_config.json`, `AGENTS.md`, and `.agents/skills/web-vision/SKILL.md` out of the box.
* **Cursor / Windsurf / Claude Code / VS Code:** Auto-discovers `.mcp.json` (or copy the `mcpServers` block into your IDE's MCP settings JSON) and run `/ide` inside `npm start` to get a ready-to-paste execution prompt.

---

## 3. Chrome DevTools MCP Tool Reference

| MCP Tool | Purpose | Key Parameters |
| :--- | :--- | :--- |
| `new_page` | Open a new visible foreground tab | `url: string, background: false` |
| `select_page` | Focus tab and elevate Chrome window to foreground | `pageId: number, bringToFront: true` |
| `resize_page` | Standardize viewport (`1280x720`) for deterministic coordinates | `pageId: number, width: 1280, height: 720` |
| `take_screenshot` | Save viewport capture locally without uploading pixels to cloud | `pageId: number, filePath: "./current_capture.png"` |
| `evaluate_script` | Inject or invoke JS helpers inside the active page | `pageId: number, function?: string, sourcePath?: string, format?: "script"` |
| `click` / `fill` | Direct UID-based interaction fallback | `pageId: number, uid: string` |
| `handle_dialog` | Accept or dismiss native browser `alert`/`confirm` dialogs | `accept: boolean` |

---

## 4. End-to-End Autonomous Execution Loop

### Step 1: Open & Focus Visible Tab
```json
{ "tool": "new_page", "url": "https://portal.example.com/form", "background": false }
```
```json
{ "tool": "select_page", "pageId": 2, "bringToFront": true }
```

### Step 2: Standardize Viewport & Inject Visual Helpers
```json
{ "tool": "resize_page", "pageId": 2, "width": 1280, "height": 720 }
```
```json
{ "tool": "evaluate_script", "pageId": 2, "sourcePath": "./src/qa-task-runner.js", "format": "script" }
```
```json
{ "tool": "evaluate_script", "pageId": 2, "sourcePath": "./src/dom-extractor.js", "format": "script" }
```

### Step 3: Local Capture, Dense DOM Extraction & Zero-Token Vision Query
```bash
node src/vision-bridge.js "./current_capture.png" "Select the primary submit or answer choice" --dom "./current_dom.json"
```

### Step 4: Live Highlighted Selection & Step Advancement
```json
{
  "tool": "evaluate_script",
  "pageId": 2,
  "function": "() => window.highlightAndSelect('opt_b', 420, 332, { verify: true, visualDelayMs: 400, highlightColor: '#10b981' })"
}
```
```json
{
  "tool": "evaluate_script",
  "pageId": 2,
  "function": "() => window.advanceWithVisualFeedback({ verify: true, visualDelayMs: 400 })"
}
```

---

## 5. Official Hybrid Execution Prompt Template

```text
Act as an Autonomous Visual QA Pilot executing the Web-Vision Hybrid Protocol.
Complete the web workflow at: [INSERT_TARGET_URL_HERE]

MANDATORY FOREGROUND & ZERO-CLOUD-VISION-TOKEN DIRECTIVES:
1. NEVER execute in headless mode or hidden background tabs.
2. Open the page with `new_page({ url: "...", background: false })` and IMMEDIATELY call
   `select_page({ pageId, bringToFront: true })` and `resize_page({ pageId, width: 1280, height: 720 })`.
3. Do NOT dump answer keys in chat.
4. Inject `src/qa-task-runner.js` and `src/dom-extractor.js` into the active tab and, for each step:
   - Capture `./current_capture.png` locally and extract `./current_dom.json`.
   - Query local vision via `node src/vision-bridge.js "./current_capture.png" "<goal>" --dom "./current_dom.json"`.
   - Click choices live on screen using `window.highlightAndSelect` (#10b981 glowing green outline).
   - Advance steps using `window.advanceWithVisualFeedback`.
5. Output only concise 1-line progress updates per step.
```
