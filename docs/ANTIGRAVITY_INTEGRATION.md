# AI Agent Integration Protocol: Antigravity + Moondream 2 Local Vision

> **CORE DIRECTIVE FOR AI AGENTS (Antigravity, Claude, Copilot, Cursor):**  
> Whenever inspecting web pages, identifying UI elements, or validating screen state via **Chrome DevTools MCP**, **DO NOT** load full-resolution `.png`/`.jpg` images into your cloud conversation context and **DO NOT** dump massive DOM trees.  
> Instead, execute the local pipeline below using the **Moondream 2 local server (`127.0.0.1:5001`)**. This eliminates **over 95% of cloud token usage** while giving you precise `(x, y)` coordinates and structured action recommendations in ~50 tokens.

---

## 1. System Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Dev as QA Engineer / Developer
    participant Agent as AI Coding Assistant (Antigravity)
    participant Browser as Chrome DevTools MCP
    participant Bridge as Local Vision Bridge (Node.js)
    participant Moondream as Moondream 2 (Vulkan / CUDA GPU)

    Dev->>Agent: Request: "Run QA tests & complete web questionnaire"
    Agent->>Browser: resize_page(1280, 720) + take_screenshot()
    Browser-->>Agent: Saved screenshot to local path
    Agent->>Browser: evaluate_script(extractCompactDOM)
    Browser-->>Agent: Compact interactive element list (~25 items)
    Agent->>Bridge: node src/vision-bridge.js screenshot.png "Find Submit" --dom dom.json
    Bridge->>Moondream: Zero-token local inference (POST /v1/chat/completions)
    Moondream-->>Bridge: Target located at (x: 640, y: 520), action: click
    Bridge-->>Agent: Compact JSON action (~50 tokens)
    Agent->>Browser: evaluate_script("document.elementFromPoint(640, 520).click()")
    Browser-->>Agent: Action executed successfully
```

---

## 2. Three-Step Autonomous Loop

### Step 1: Standardize Viewport & Capture State
Standardize the browser window to `1280x720` for consistent coordinate mapping:

1. **Resize Window**:
   ```json
   { "tool": "resize_page", "width": 1280, "height": 720 }
   ```
2. **Take Local Screenshot**:
   Save the screenshot locally without reading it into the LLM context:
   ```json
   { "tool": "take_screenshot", "filePath": "./captura_atual.png" }
   ```
3. **Extract Compact DOM (Zero Bloat)**:
   Run `src/dom-extractor.js` via `evaluate_script` to get the top visible interactive elements:
   ```javascript
   () => {
     const selector = 'button, a[href], input, select, textarea, [role="button"], [role="radio"]';
     return Array.from(document.querySelectorAll(selector))
       .map((el, idx) => {
         const r = el.getBoundingClientRect();
         if (r.width < 5 || r.height < 5 || r.top < 0 || r.top > window.innerHeight) return null;
         return {
           idx,
           tag: el.tagName,
           id: el.id || undefined,
           text: (el.innerText || el.value || el.placeholder || '').trim().slice(0, 40),
           aria: el.getAttribute('aria-label') || undefined,
           x: Math.round(r.left + r.width / 2),
           y: Math.round(r.top + r.height / 2)
         };
       })
       .filter(Boolean)
       .slice(0, 25);
   }
   ```
   Save the returned JSON array to `dom_atual.json`.

---

### Step 2: Query Moondream 2 Locally (Zero Cloud Token Cost)

Invoke `src/vision-bridge.js` using `run_command`:

```powershell
node src/vision-bridge.js "./captura_atual.png" "Find the Next Question or Submit button" --dom "./dom_atual.json"
```

The script returns an ultra-compact JSON action:

```json
{
  "ok": true,
  "engine": "vulkan-http-server",
  "goal": "Find the Next Question or Submit button",
  "visionReading": "The page displays Question 3 with 4 multiple-choice options. The 'Next' button is in the bottom right corner.",
  "recommendedAction": {
    "action": "click",
    "targetText": "Next",
    "selector": null,
    "id": "btn-next-step",
    "x": 860,
    "y": 640
  }
}
```

---

### Step 3: Execute Action with Sub-Second Precision

Using the coordinates or element ID returned, dispatch the click or fill action via `evaluate_script`:

```javascript
() => {
  // If element ID was matched:
  const elById = document.getElementById("btn-next-step");
  if (elById) {
    elById.click();
    return { executed: true, method: "id" };
  }

  // Fallback to coordinates:
  const target = document.elementFromPoint(860, 640);
  if (target) {
    target.click();
    return { executed: true, method: "point", tag: target.tagName };
  }

  return { executed: false };
}
```

---

## 3. High Performance Tip
Keep the local server script running in the background (`npm run start:auto`, `scripts/start-auto.bat`, `scripts/start-vulkan.bat`, or `start-cuda.bat`). With the weights permanently resident in GPU VRAM (or RAM), inference takes **under 0.8 seconds per step**, compared to 3–6 seconds for multi-megabyte cloud vision API roundtrips.

When initiating testing on an unfamiliar workstation, Antigravity or the developer can run `npm run detect` to immediately discover the optimal hardware profile and acceleration backend.
