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

### Pattern B: Selecting Choices & Dispatching Events
Modern frontend frameworks (React, Vue, Angular) listen for synthetic event dispatches. When clicking an input programmatically:

```javascript
function selectRadioOrCheckbox(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return false;
  el.checked = true;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.click();
  return true;
}
```

### Pattern C: Modal Confirmation & Final Submission
In many multi-stage questionnaires, clicking "Submit" opens an asynchronous confirmation modal. The QA loop must detect and confirm modal overlays:

```javascript
function handleSubmissionModal() {
  const modalConfirmBtn = document.querySelector(
    '.modal.show button.btn-primary, [role="dialog"] button.btn-primary, input[id*="confirmyes"]'
  );
  if (modalConfirmBtn) {
    modalConfirmBtn.click();
    return { status: 'modal_confirmed' };
  }
  return { status: 'no_modal_active' };
}
```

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
