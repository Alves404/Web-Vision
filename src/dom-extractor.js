/**
 * DOM Extractor - Compact Interactive Element Scanner
 *
 * Designed to be executed directly in the browser via:
 * - Chrome DevTools Protocol / evaluate_script
 * - Playwright: page.evaluate(domExtractor)
 * - Puppeteer: page.evaluate(domExtractor)
 * - Browser Developer Tools Console
 *
 * Extracts clickable & input elements currently visible in the active viewport,
 * calculating their exact (x, y) center coordinates with zero excess DOM bloat.
 */

function extractCompactDOM(maxElements = 30) {
  const selector = 'button, a[href], input, select, textarea, [role="button"], [role="checkbox"], [role="radio"], [role="tab"]';
  const elements = Array.from(document.querySelectorAll(selector));
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  const results = [];

  for (let idx = 0; idx < elements.length; idx += 1) {
    const el = elements[idx];
    const rect = el.getBoundingClientRect();

    // Filter out invisible or off-screen elements
    if (rect.width < 6 || rect.height < 6) continue;
    if (rect.bottom < 0 || rect.top > viewportHeight) continue;
    if (rect.right < 0 || rect.left > viewportWidth) continue;

    // Check computed visibility
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;

    const label = (
      el.innerText ||
      el.value ||
      el.getAttribute('placeholder') ||
      el.getAttribute('aria-label') ||
      el.getAttribute('title') ||
      ''
    ).replace(/\s+/g, ' ').trim().slice(0, 45);

    results.push({
      idx: results.length,
      tag: el.tagName,
      id: el.id || undefined,
      name: el.getAttribute('name') || undefined,
      type: el.getAttribute('type') || undefined,
      text: label || undefined,
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    });

    if (results.length >= maxElements) break;
  }

  return results;
}

if (typeof window !== 'undefined') {
  window.extractCompactDOM = extractCompactDOM;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { extractCompactDOM };
}
