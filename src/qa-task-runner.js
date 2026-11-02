/**
 * QA Task Runner - Generalized Form & Questionnaire Automation Engine
 *
 * Provides reusable browser-side execution functions and visual workflow patterns
 * for QA engineers and autonomous agents to automate:
 * - Multi-step wizards and registration funnels
 * - Dynamic surveys and questionnaire assessments
 * - Enterprise form filling with real-time visual feedback (Tab 2 Live View)
 * - Modal confirmations and state progression
 *
 * Can be injected via Chrome DevTools MCP (evaluate_script) or test frameworks.
 */

'use strict';

/**
 * Browser-injected function: Displays a floating real-time status HUD badge on screen
 */
function showLiveBadge(text, color = '#10b981', durationMs = 2500) {
  const BADGE_ID = 'web-vision-live-hud';
  let badge = document.getElementById(BADGE_ID);

  if (!badge) {
    badge = document.createElement('div');
    badge.id = BADGE_ID;
    badge.style.cssText = `
      position: fixed;
      top: 18px;
      right: 18px;
      z-index: 2147483647;
      padding: 10px 16px;
      border-radius: 8px;
      background: rgba(15, 23, 42, 0.94);
      backdrop-filter: blur(8px);
      color: #ffffff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.2px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
      pointer-events: none;
      transition: opacity 0.3s ease, transform 0.3s ease;
      display: flex;
      align-items: center;
      gap: 8px;
    `;
    document.body.appendChild(badge);
  }

  badge.style.borderColor = color;
  badge.style.border = `2px solid ${color}`;
  badge.innerHTML = `<span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:${color}; box-shadow:0 0 8px ${color};"></span> ${text}`;
  badge.style.opacity = '1';
  badge.style.transform = 'translateY(0)';

  if (window._wvBadgeTimer) {
    clearTimeout(window._wvBadgeTimer);
  }

  if (durationMs > 0) {
    window._wvBadgeTimer = setTimeout(() => {
      if (badge) {
        badge.style.opacity = '0';
        badge.style.transform = 'translateY(-6px)';
      }
    }, durationMs);
  }
}

/**
 * Browser-injected function: Removes the floating HUD badge
 */
function clearLiveBadge() {
  const badge = document.getElementById('web-vision-live-hud');
  if (badge) {
    badge.remove();
  }
}

/**
 * Browser-injected function: Extracts structured questionnaire or form state
 */
function inspectFormState() {
  // Detect question blocks (common in LMS, HR platforms, survey engines, Typeform, Moodle)
  const questionContainers = Array.from(
    document.querySelectorAll('.question, .form-group, fieldset, [data-question-id], .qtext, .survey-question')
  );

  const parsedQuestions = questionContainers.map((container, qIdx) => {
    const textEl = container.querySelector('.qtext, .question-text, legend, label, h3, h4, .title');
    const questionText = textEl ? textEl.innerText.trim() : container.innerText.slice(0, 100);

    const inputs = Array.from(container.querySelectorAll('input[type="radio"], input[type="checkbox"], option'));
    const options = inputs.map((inp, optIdx) => {
      const parentLabel = inp.closest('label') || inp.parentElement;
      return {
        optIdx,
        id: inp.id || null,
        value: inp.value || null,
        name: inp.name || null,
        checked: !!inp.checked || !!inp.selected,
        text: parentLabel ? parentLabel.innerText.replace(/\s+/g, ' ').trim() : ''
      };
    });

    return {
      qIdx,
      questionText,
      options
    };
  }).filter((q) => q.options.length > 0 || q.questionText.length > 5);

  // Detect action buttons
  const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], a.btn'));
  const nextBtn = buttons.find((b) => {
    const text = (b.innerText || b.value || '').toUpperCase();
    return text.includes('NEXT') || text.includes('AVANÇAR') || text.includes('PROXIMO') || text.includes('CONTINUE');
  });

  const submitBtn = buttons.find((b) => {
    const text = (b.innerText || b.value || '').toUpperCase();
    return text.includes('SUBMIT') || text.includes('ENVIAR') || text.includes('FINISH') || text.includes('FINALIZAR') || text.includes('CONCLUIR');
  });

  return {
    questionsCount: parsedQuestions.length,
    questions: parsedQuestions.slice(0, 10),
    hasNextButton: !!nextBtn,
    nextButtonText: nextBtn ? (nextBtn.innerText || nextBtn.value).trim() : null,
    hasSubmitButton: !!submitBtn,
    submitButtonText: submitBtn ? (submitBtn.innerText || submitBtn.value).trim() : null
  };
}

/**
 * Browser-injected function: Selects a choice with smooth scroll and visual glowing highlight
 * Allows the user watching the screen to see exactly what option was answered.
 */
function highlightAndSelect(inputId, coordinateX, coordinateY, options = {}) {
  const visualDelayMs = options.visualDelayMs !== undefined ? options.visualDelayMs : 350;
  const highlightColor = options.highlightColor || '#10b981';
  const label = options.label || 'Opção';

  let target = null;
  let method = 'none';

  if (inputId) {
    target = document.getElementById(inputId);
    if (target) method = 'element_id';
  }

  if (!target && typeof coordinateX === 'number' && typeof coordinateY === 'number') {
    target = document.elementFromPoint(coordinateX, coordinateY);
    if (target) method = 'coordinates';
  }

  if (!target) {
    return { ok: false, error: 'Target element not found' };
  }

  // Find container or label for broader highlight if element is a small radio button
  const highlightBox = target.closest('label') || target.parentElement || target;

  // 1. Smooth scroll element into view so the user clearly sees it
  try {
    highlightBox.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  } catch (e) {
    highlightBox.scrollIntoView(true);
  }

  // 2. Apply temporary luminous highlight
  const origOutline = highlightBox.style.outline;
  const origBoxShadow = highlightBox.style.boxShadow;
  const origTransition = highlightBox.style.transition;

  highlightBox.style.transition = 'all 0.2s ease-in-out';
  highlightBox.style.outline = `3px solid ${highlightColor}`;
  highlightBox.style.boxShadow = `0 0 18px ${highlightColor}`;
  highlightBox.style.borderRadius = '4px';

  // 3. Display live HUD badge
  showLiveBadge(`Respondendo: ${label}`, highlightColor, visualDelayMs + 1000);

  // 4. Mark checked and dispatch events
  if (target.tagName === 'INPUT' && (target.type === 'radio' || target.type === 'checkbox')) {
    target.checked = true;
  }
  target.dispatchEvent(new Event('input', { bubbles: true }));
  target.dispatchEvent(new Event('change', { bubbles: true }));
  target.click();

  // 5. Clean up visual highlight
  setTimeout(() => {
    try {
      highlightBox.style.outline = origOutline;
      highlightBox.style.boxShadow = origBoxShadow;
      highlightBox.style.transition = origTransition;
    } catch (e) {
      // Ignore cleanup error if DOM detached
    }
  }, Math.max(visualDelayMs, 300));

  return {
    ok: true,
    method,
    id: inputId || target.id || null,
    tag: target.tagName,
    x: coordinateX,
    y: coordinateY,
    visualPaced: true
  };
}

/**
 * Backward compatibility wrapper for selectChoice
 */
function selectChoice(inputId, coordinateX, coordinateY) {
  return highlightAndSelect(inputId, coordinateX, coordinateY);
}

/**
 * Browser-injected function: Advances or confirms step with visual feedback
 */
function advanceWithVisualFeedback(options = {}) {
  const visualDelayMs = options.visualDelayMs !== undefined ? options.visualDelayMs : 300;

  // 1. Check for open confirmation modal first
  const confirmBtn = document.querySelector(
    '.modal.show button.btn-primary, .modal.fade.in button.btn-primary, [role="dialog"] button.btn-primary, input[id^="id_yuiconfirmyes"], button.btn-confirm'
  );
  if (confirmBtn) {
    showLiveBadge('Confirmando modal de envio...', '#f59e0b', 2000);
    confirmBtn.style.outline = '3px solid #f59e0b';
    confirmBtn.style.boxShadow = '0 0 16px #f59e0b';
    confirmBtn.click();
    return { status: 'modal_confirmed', label: confirmBtn.innerText || confirmBtn.value };
  }

  // 2. Look for explicit Next or Submit buttons
  const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], a.btn'));
  const targetBtn = buttons.find((b) => {
    const text = (b.innerText || b.value || '').toUpperCase();
    return (
      text.includes('NEXT') ||
      text.includes('AVANÇAR') ||
      text.includes('SUBMIT') ||
      text.includes('ENVIAR') ||
      text.includes('FINISH') ||
      text.includes('PROXIMO')
    );
  });

  if (targetBtn) {
    const label = (targetBtn.innerText || targetBtn.value).trim();
    showLiveBadge(`Avançando: ${label}`, '#3b82f6', 2000);

    try {
      targetBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
      targetBtn.scrollIntoView(true);
    }

    targetBtn.style.outline = '3px solid #3b82f6';
    targetBtn.style.boxShadow = '0 0 16px #3b82f6';

    targetBtn.click();
    return { status: 'button_clicked', label };
  }

  return { status: 'no_target_found' };
}

/**
 * Browser-injected function: Waits for dynamic DOM mutations to settle (React/Vue/Moodle loaders)
 */
function waitForStableDOM(maxWaitMs = 1200, checkIntervalMs = 150) {
  return new Promise((resolve) => {
    let lastDomSize = document.body ? document.body.innerHTML.length : 0;
    let stableCount = 0;
    const start = Date.now();

    const interval = setInterval(() => {
      const currentSize = document.body ? document.body.innerHTML.length : 0;
      if (currentSize === lastDomSize) {
        stableCount += 1;
      } else {
        stableCount = 0;
        lastDomSize = currentSize;
      }

      if (stableCount >= 2 || Date.now() - start >= maxWaitMs) {
        clearInterval(interval);
        resolve({ stable: true, elapsedMs: Date.now() - start });
      }
    }, checkIntervalMs);
  });
}

/**
 * Backward compatibility wrapper for advanceOrConfirmStep
 */
function advanceOrConfirmStep() {
  return advanceWithVisualFeedback();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    showLiveBadge,
    clearLiveBadge,
    waitForStableDOM,
    inspectFormState,
    highlightAndSelect,
    selectChoice,
    advanceWithVisualFeedback,
    advanceOrConfirmStep
  };
}
