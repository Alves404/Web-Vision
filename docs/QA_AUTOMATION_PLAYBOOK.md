# QA Automation Playbook: Visual Web Testing & Questionnaire Automation

## 1. Overview
In modern Quality Assurance (QA) and end-to-end (E2E) web testing, automated scripts frequently struggle with:
* Dynamic CSS class generators (Tailwind, styled-components, CSS modules) that break traditional XPath/CSS selectors.
* Complex multi-step wizards, surveys, and certification questionnaires where DOM elements mutate dynamically.
* Canvas-rendered UI elements, complex SVGs, or custom web components.

This playbook explains how to combine **Chrome DevTools MCP** with **Moondream 2 local visual inference** to create resilient, token-optimized QA automation pipelines that work on **any web portal**.

---

## 2. Cloud Token Cost Comparison

| Metric | Cloud VLM Approach (e.g. GPT-4o / Claude 3.5 Sonnet) | Local Moondream 2 + DOM Fusion |
| :--- | :--- | :--- |
| **Token Cost per Screen** | ~1,500 – 2,500 tokens | **~50 tokens** (Action JSON only) |
| **50-Step QA Test Run Cost** | 100,000 – 125,000 tokens ($0.75 - $2.50 per run) | **0 Cloud Vision Tokens ($0.00)** |
| **Network Latency** | 3.0s – 7.0s per screenshot upload | **0.4s – 0.9s (local GPU VRAM)** |
| **Confidentiality / Privacy** | Internal screenshots sent to external cloud APIs | **100% on-premises / local machine** |
| **Rate Limit Risk** | High during intensive test suites | **None** |

---

## 3. Generalized Questionnaire & Form Resolution Patterns

### Pattern A: Extracting Question & Multiple Choice Options
Use `src/qa-task-runner.js` to inspect standard form structures:

```javascript
// Injected into page via evaluate_script:
(() => {
  const containers = Array.from(document.querySelectorAll('.question, fieldset, .form-group, [role="radiogroup"]'));
  return containers.map((c, idx) => ({
    questionIndex: idx,
    questionText: (c.querySelector('legend, label, h3, h4, .qtext')?.innerText || '').trim(),
    options: Array.from(c.querySelectorAll('input[type="radio"], input[type="checkbox"], label')).map((opt, oIdx) => ({
      optionIndex: oIdx,
      id: opt.id || opt.querySelector('input')?.id,
      text: opt.innerText.trim()
    }))
  }));
})();
```

### Pattern B: Selecting Choices with Smooth Scroll & Glowing Highlight (Live View)
When running automated QA where a human engineer or user is watching the screen, instant jumps can be jarring and hard to follow. Use `highlightAndSelect` from `src/qa-task-runner.js`:

```javascript
// Smoothly scrolls to target, adds luminous highlight, shows live HUD badge, and dispatches events
function highlightAndSelect(elementId, coordinateX, coordinateY, options = {}) {
  const visualDelayMs = options.visualDelayMs || 350;
  const highlightColor = options.highlightColor || '#10b981';
  
  let target = elementId ? document.getElementById(elementId) : document.elementFromPoint(coordinateX, coordinateY);
  if (!target) return false;

  const highlightBox = target.closest('label') || target.parentElement || target;
  
  // 1. Smooth scroll to center of screen
  highlightBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  
  // 2. Glowing pulse outline
  highlightBox.style.outline = `3px solid ${highlightColor}`;
  highlightBox.style.boxShadow = `0 0 18px ${highlightColor}`;

  // 3. Dispatch selection
  if (target.tagName === 'INPUT') target.checked = true;
  target.dispatchEvent(new Event('input', { bubbles: true }));
  target.dispatchEvent(new Event('change', { bubbles: true }));
  target.click();

  // 4. Restore after user-visible delay
  setTimeout(() => {
    highlightBox.style.outline = '';
    highlightBox.style.boxShadow = '';
  }, visualDelayMs);

  return true;
}
```

### Pattern C: Modal Confirmation & Final Submission
In many multi-stage questionnaires, clicking "Submit" opens an asynchronous confirmation modal. Use `advanceWithVisualFeedback`:

```javascript
function advanceWithVisualFeedback() {
  const modalConfirmBtn = document.querySelector(
    '.modal.show button.btn-primary, [role="dialog"] button.btn-primary, input[id*="confirmyes"]'
  );
  if (modalConfirmBtn) {
    modalConfirmBtn.style.outline = '3px solid #f59e0b';
    modalConfirmBtn.click();
    return { status: 'modal_confirmed' };
  }

  const nextBtn = Array.from(document.querySelectorAll('button, input[type="submit"], a.btn')).find(b => 
    /NEXT|AVANÇAR|SUBMIT|ENVIAR|FINISH|PROXIMO/i.test(b.innerText || b.value || '')
  );
  if (nextBtn) {
    nextBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    nextBtn.style.outline = '3px solid #3b82f6';
    nextBtn.click();
    return { status: 'button_clicked' };
  }

  return { status: 'no_target_found' };
}
```

### Pattern D: Multi-Tab Second Tab Orchestration
When launching tasks in Antigravity IDE:
1. `new_page("https://target-portal.com")` opens **Tab 2** (completely clean session, no Google/personal login).
2. `select_page(tab2Id)` brings **Tab 2** into foreground focus on the user's active monitor so they can watch live.
3. As the visual QA runner loops through questions, the user observes the smooth scrolling, fluorescent green borders highlighting selected options, and automated progression in real time.

---

## 4. Headless Testing Pipeline Integration
This architecture integrates cleanly into continuous integration (CI) or automated test suites:

```text
[CI / Headless Chrome]
         │
         ├──> Take Viewport Snapshot (take_screenshot)
         ├──> Run Compact DOM Extraction (evaluate_script)
         │
[Local Moondream 2 Service (127.0.0.1:5001)]
         │
         └──> Query Visual Layout -> JSON Verification Response -> Assert Pass/Fail
```

By decoupling vision processing from cloud model limits, test suites can run 24/7 without incurring API bills or exceeding provider quotas.
