/**
 * DOM Extractor - Semantic Interactive Element & Question Scanner
 *
 * Extracts clickable & input elements currently visible in the active viewport,
 * resolving true label texts for radio/checkbox options, filtering out
 * header/footer navigation noise, and producing an ultra-dense representation
 * to minimize Moondream 2 token latency.
 *
 * Designed to be executed directly in the browser via:
 * - Chrome DevTools Protocol / evaluate_script
 * - Playwright: page.evaluate(domExtractor)
 * - Puppeteer: page.evaluate(domExtractor)
 * - Browser Developer Tools Console
 */

'use strict';

/**
 * Resolves the true human-visible text associated with an interactive element,
 * specially handling radio buttons and checkboxes whose text resides in labels.
 */
function resolveElementText(el) {
  if (!el) return '';

  const tag = el.tagName ? el.tagName.toUpperCase() : '';
  const type = el.getAttribute ? (el.getAttribute('type') || '').toLowerCase() : '';

  // 1. Radio and Checkbox inputs: Text is almost always in associated label or parent container
  if (tag === 'INPUT' && (type === 'radio' || type === 'checkbox')) {
    // Check label[for="id"]
    if (el.id) {
      try {
        const forLabel = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (forLabel && forLabel.innerText) {
          const t = forLabel.innerText.replace(/\s+/g, ' ').trim();
          if (t.length > 0) return t;
        }
      } catch (e) {}
    }

    // Check wrapping label
    const wrappingLabel = el.closest('label');
    if (wrappingLabel && wrappingLabel.innerText) {
      const t = wrappingLabel.innerText.replace(/\s+/g, ' ').trim();
      if (t.length > 0) return t;
    }

    // Check parent or adjacent sibling (e.g., <div><input> <span>Option text</span></div>)
    if (el.nextElementSibling && el.nextElementSibling.innerText) {
      const t = el.nextElementSibling.innerText.replace(/\s+/g, ' ').trim();
      if (t.length > 0) return t;
    }

    const parent = el.parentElement;
    if (parent && parent.innerText) {
      const t = parent.innerText.replace(/\s+/g, ' ').trim();
      if (t.length > 0 && t.length < 120) return t;
    }
  }

  // 2. Buttons, Links, Options, General inputs
  const directText = (
    el.innerText ||
    (tag === 'INPUT' && /^(button|submit|reset)$/.test(type) ? el.value : '') ||
    el.getAttribute('aria-label') ||
    el.getAttribute('placeholder') ||
    el.getAttribute('title') ||
    el.getAttribute('alt') ||
    ''
  ).replace(/\s+/g, ' ').trim();

  // If input has generic value like "on", "true", "1", ignore it
  if (/^(on|true|false|1|0)$/i.test(directText) && el.parentElement) {
    const parentText = el.parentElement.innerText.replace(/\s+/g, ' ').trim();
    if (parentText.length > 0 && parentText.length < 100) return parentText;
  }

  return directText;
}

/**
 * Checks if an element is non-content boilerplate (headers, footers, navbars, cookie notices)
 */
function isNoiseElement(el) {
  if (!el || !el.closest) return false;

  // Skip global navigational headers and footers
  if (el.closest('header:not(.quiz-header), footer, nav, [role="navigation"]')) {
    return true;
  }

  // Skip common cookie banners and consent overlays
  if (el.closest('#cookie-banner, .cookie-banner, .privacy-banner, #onetrust-consent-sdk, [aria-label*="cookie" i]')) {
    return true;
  }

  // Skip social share and generic terms links
  const text = (el.innerText || '').toLowerCase().trim();
  if (/^(privacy policy|política de privacidade|terms of use|termos de uso|cookies|all rights reserved|direitos reservados|sobre nós|about us|sair|log out)$/i.test(text)) {
    return true;
  }

  return false;
}

/**
 * Detects the active question text currently visible in viewport
 */
function detectActiveQuestion(root = document) {
  const selectors = [
    '.question .qtext',
    '.question-text',
    '.survey-question-text',
    'fieldset legend',
    '[data-question-text]',
    '.quiz-question',
    'h2.question-title',
    'h3.question-title'
  ];

  for (const sel of selectors) {
    const el = root.querySelector(sel);
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.top >= 0 && rect.bottom <= window.innerHeight && el.innerText.trim().length > 5) {
        return el.innerText.replace(/\s+/g, ' ').trim().slice(0, 160);
      }
    }
  }

  // Fallback: look for general prominent heading in main
  const headings = Array.from(root.querySelectorAll('main h2, main h3, form h2, form h3, fieldset legend'));
  for (const h of headings) {
    const rect = h.getBoundingClientRect();
    if (rect.top >= 0 && rect.bottom <= window.innerHeight && h.innerText.trim().length > 8) {
      return h.innerText.replace(/\s+/g, ' ').trim().slice(0, 160);
    }
  }

  return null;
}

/**
 * Serializes extracted elements into an ultra-dense, token-efficient notation:
 * [1] "A) Mitochondria" (id:opt_1, x:420, y:310)
 * [BTN] "Next" (id:btn_next, x:600, y:500)
 */
function formatDenseDOM(elements, questionText = null) {
  const lines = [];

  if (questionText) {
    lines.push(`QUESTION: "${questionText}"`);
  }

  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    const tag = el.tag ? el.tag.toUpperCase() : '';
    const type = el.type ? el.type.toLowerCase() : '';

    let prefix = `[${el.idx}]`;
    if (type === 'radio') prefix = `(R${el.idx})`;
    else if (type === 'checkbox') prefix = `[C${el.idx}]`;
    else if (tag === 'BUTTON' || (tag === 'INPUT' && /submit|button/i.test(type))) prefix = `[BTN]`;
    else if (tag === 'A') prefix = `[LINK]`;

    const cleanText = (el.text || '').slice(0, 50).replace(/["\n\r]/g, ' ').trim();
    const idPart = el.id ? `id:${el.id}, ` : '';
    lines.push(`${prefix} "${cleanText}" (${idPart}x:${el.x}, y:${el.y})`);
  }

  return lines.join('\n');
}

/**
 * Main DOM extraction function
 */
function extractCompactDOM(maxElements = 25, root = document) {
  const selector = 'button, a[href], input, select, textarea, [role="button"], [role="checkbox"], [role="radio"], [role="tab"]';
  const elements = Array.from(root.querySelectorAll(selector));
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  const results = [];
  const questionText = detectActiveQuestion(root);

  for (let idx = 0; idx < elements.length; idx += 1) {
    const el = elements[idx];
    if (el.matches(':disabled, [aria-disabled="true"], input[type="password"]') ||
        el.closest('[inert], [aria-hidden="true"]')) continue;
    const rect = el.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    if (!el.contains(document.elementFromPoint(x, y))) continue;

    // Filter out invisible, zero-size, or off-screen elements
    if (rect.width < 5 || rect.height < 5) continue;
    if (rect.bottom < 0 || rect.top > viewportHeight) continue;
    if (rect.right < 0 || rect.left > viewportWidth) continue;

    // Check computed visibility
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;

    // Filter out navigation/footer noise
    if (isNoiseElement(el)) continue;

    // Extract true label/text
    const label = resolveElementText(el).slice(0, 60);

    // Skip empty non-interactive anchors
    if (!label && el.tagName === 'A') continue;

    results.push({
      idx: results.length,
      tag: el.tagName,
      id: el.id || undefined,
      role: el.getAttribute('role') || undefined,
      name: el.getAttribute('name') || undefined,
      type: el.getAttribute('type') || undefined,
      text: label || undefined,
      x, y,
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    });

    if (results.length >= maxElements) break;
  }

  // Attach metadata and dense formatting directly to results array
  results.question = questionText;
  results.dense = formatDenseDOM(results, questionText);

  return results;
}

// JSON transport for MCP. Array properties do not survive JSON serialization.
// Pass the same visible container UID to evaluate_script and take_screenshot.
function extractDOMSnapshot(maxElements = 25, root = document) {
  let region;
  if (root !== document) {
    const { left, top, right, bottom, width, height } = root.getBoundingClientRect();
    if (!root.isConnected || width <= 0 || height <= 0 || left < 0 || top < 0 ||
        right > window.innerWidth || bottom > window.innerHeight) {
      throw new Error('Region must be fully visible. Capture a fresh viewport snapshot instead.');
    }
    region = { x: Math.round(left), y: Math.round(top), width: Math.round(width), height: Math.round(height) };
  }
  const items = extractCompactDOM(maxElements, root);
  const elements = region ? items.filter(el =>
    el.x >= region.x && el.y >= region.y &&
    el.x < region.x + region.width && el.y < region.y + region.height
  ).map(el => ({ ...el, x: el.x - region.x, y: el.y - region.y })) : items;
  return { question: items.question, elements, region };
}

if (typeof window !== 'undefined') {
  Object.assign(window, {
    extractCompactDOM,
    extractDOMSnapshot,
    resolveElementText,
    isNoiseElement,
    detectActiveQuestion,
    formatDenseDOM
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    extractCompactDOM,
    extractDOMSnapshot,
    resolveElementText,
    isNoiseElement,
    detectActiveQuestion,
    formatDenseDOM
  };
}
