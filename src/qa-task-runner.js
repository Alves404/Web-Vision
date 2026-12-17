/**
 * QA Task Runner - Generalized Form & Questionnaire Automation Engine
 *
 * Provides reusable browser-side execution functions and visual workflow patterns
 * for QA engineers and autonomous agents to automate:
 * - Multi-step wizards and registration funnels
 * - Dynamic surveys and questionnaire assessments
 * - Enterprise form filling with real-time visual feedback (Foreground Live View)
 * - Modal confirmations and state progression
 *
 * Can be injected via Chrome DevTools MCP (evaluate_script) or test frameworks.
 */

'use strict';

/**
 * No-op stubs preserved for backward compatibility (HUD overlay removed to avoid
 * DOM mutation delays and visual noise during Moondream screenshot capture).
 */
function showLiveBadge() {}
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
    return text.includes('NEXT') || text.includes('AVANÇAR') || text.includes('PROXIMO') || text.includes('PRÓXIMO') || text.includes('CONTINUE');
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
 * Allows the user watching the screen to see exactly what option was answered without HUD overlays.
 */
function highlightAndSelect(inputId, coordinateX, coordinateY, options = {}) {
  const visualDelayMs = options.visualDelayMs !== undefined ? options.visualDelayMs : 400;
  const highlightColor = options.highlightColor || '#10b981';

  try {
    window.focus();
  } catch (e) {}

  let target = null;
  let method = 'none';

  if (inputId) {
    target = document.getElementById(inputId);
    if (target) method = 'element_id';
  }

  if (!inputId && !target && typeof coordinateX === 'number' && typeof coordinateY === 'number') {
    target = document.elementFromPoint(coordinateX, coordinateY)?.closest('input, button, select, textarea, a[href], [role=button], [role=radio], [role=checkbox]');
    if (target) method = 'coordinates';
  }

  if (!canInteract(target)) {
    return { ok: false, error: 'Target element not found' };
  }

  // Find container or label for broader highlight if element is a small radio button
  const highlightBox = target.closest('label') || target;

  // 1. Scroll element into view so the user clearly sees it
  try {
    highlightBox.scrollIntoView({ behavior: options.verify ? 'smooth' : 'auto', block: 'center', inline: 'nearest' });
  } catch (e) {
    highlightBox.scrollIntoView(true);
  }

  // 2. Apply temporary luminous highlight on the element itself
  const origOutline = highlightBox.style.outline;
  const origBoxShadow = highlightBox.style.boxShadow;
  const origRadius = highlightBox.style.borderRadius;
  const origTransition = highlightBox.style.transition;

  highlightBox.style.transition = 'outline 0.15s ease-in-out, box-shadow 0.15s ease-in-out';
  highlightBox.style.outline = `3px solid ${highlightColor}`;
  highlightBox.style.boxShadow = `0 0 14px ${highlightColor}`;
  highlightBox.style.borderRadius = '4px';

  function restore() {
    highlightBox.style.outline = origOutline;
    highlightBox.style.boxShadow = origBoxShadow;
    highlightBox.style.transition = origTransition;
    highlightBox.style.borderRadius = origRadius;
  }

  function perform() {
    if (!canInteract(target) || (inputId && document.getElementById(inputId) !== target)) {
      return { ok: false, error: 'Target changed before click' };
    }
    const rect = target.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    if (!target.contains(top)) return { ok: false, error: 'Target obscured or outside viewport' };
    const currentLabel = window.resolveElementText?.(target) || target.innerText || target.value || target.getAttribute?.('aria-label') || '';
    const expectedLabel = options.expectedText ? String(options.expectedText).trim().slice(0, 60) : '';
    if (expectedLabel && currentLabel.trim().slice(0, 60) !== expectedLabel) {
      return { ok: false, error: 'Target label changed' };
    }
    const selectable = target.tagName === 'INPUT' && /^(radio|checkbox)$/.test(target.type);
    // Native click handles state and input/change events exactly once.
    if (!selectable || !target.checked) target.click();
    return {
      ok: !selectable || target.checked, method, id: target.id || null, tag: target.tagName,
      x: coordinateX, y: coordinateY, visualPaced: true,
      verified: selectable ? target.checked : null
    };
  }

  if (options.verify) {
    return (async () => {
      try {
        await new Promise(resolve => setTimeout(resolve, visualDelayMs));
        const result = perform();
        if (!result.ok) return result;
        const { stable } = await waitForStableDOM();
        if (result.verified !== null) result.verified = target.isConnected && target.checked;
        return { ...result, stable, ok: stable && result.verified !== false };
      } finally {
        restore();
      }
    })();
  }
  setTimeout(restore, Math.max(visualDelayMs, 200));
  return perform();
}

function canInteract(el) {
  return !!el && el.isConnected && !el.matches(':disabled, [aria-disabled="true"]') &&
    !el.closest('[inert], [hidden], [aria-hidden="true"]') &&
    el.getClientRects().length > 0 && window.getComputedStyle(el).visibility === 'visible' &&
    window.getComputedStyle(el).opacity !== '0';
}

function navigationIntent(text) {
  const label = String(text || '').toLowerCase().trim().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[-_]+/g, ' ')
    .replace(/^(?:click(?: on)? |press |clique (?:em |no )?|btn )/, '')
    .replace(/(?: to advance|[.!→»]+)$/, '').trim();
  if (/^(next|advance|continue|avancar|continuar|proxim[oa])(?: (?:question|step|page|questao|pagina|etapa))?$/.test(label)) return 'next';
  if (/^(submit|send|enviar)(?: (?:form|formulario|answers|respostas))?$/.test(label)) return 'submit';
  if (/^(finish|finalizar|concluir)$/.test(label)) return 'finish';
  if (/^(confirm|confirmar|yes|sim|ok)$/.test(label)) return 'confirm';
  return null;
}

/**
 * Backward compatibility wrapper for selectChoice
 */
function selectChoice(inputId, coordinateX, coordinateY) {
  return highlightAndSelect(inputId, coordinateX, coordinateY);
}

/**
 * Browser-injected function: Advances or confirms step with lightweight visual outline
 */
function advanceWithVisualFeedback(options = {}) {
  const intent = options.intent || 'next';
  const dialogs = Array.from(document.querySelectorAll('dialog[open], .modal.show, .modal.in, [role="dialog"]')).filter(canInteract);
  if (dialogs.length > 1) return { ok: false, status: 'ambiguous' };
  const [dialog] = dialogs;
  if (dialog && intent !== 'confirm') return { ok: false, status: 'confirmation_required' };
  if (!dialog && intent === 'confirm') return { ok: false, status: 'no_dialog' };
  const buttons = Array.from((dialog || document).querySelectorAll('button, input[type="submit"], input[type="button"], a.btn, [role="button"]'));
  const label = el => (el.innerText || el.value || el.getAttribute('aria-label') || '').trim();
  const targets = buttons.filter(el => canInteract(el) && navigationIntent(label(el)) === intent);
  if (targets.length !== 1) return { ok: false, status: targets.length ? 'ambiguous' : 'no_target_found' };
  const target = targets[0];
  const rect = target.getBoundingClientRect();
  const initialUrl = window.location.href;
  const initialQuestion = window.detectActiveQuestion?.();
  if (!target.id && !target.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))) {
    return { ok: false, status: 'blocked' };
  }
  const result = highlightAndSelect(target.id, rect.left + rect.width / 2, rect.top + rect.height / 2,
    { ...options, expectedText: label(target) });
  const report = res => {
    const changed = dialog ? !canInteract(dialog) :
      window.location.href !== initialUrl || !target.isConnected ||
      (initialQuestion && window.detectActiveQuestion?.() !== initialQuestion);
    const verified = !!(res.ok && changed);
    return {
      ...res, label: label(target), verified,
      ok: options.verify ? verified : res.ok,
      status: !res.ok ? 'blocked' : options.verify && !verified ? 'unverified' :
        dialog ? 'modal_confirmed' : 'button_clicked'
    };
  };
  return options.verify ? Promise.resolve(result).then(report) : report(result);
}

/**
 * Browser-injected function: Waits for dynamic DOM mutations to settle (React/Vue/Moodle loaders)
 */
function waitForStableDOM(maxWaitMs = 1200, checkIntervalMs = 150) {
  return new Promise((resolve) => {
    const start = Date.now();
    let lastMutation = start;
    const observer = new MutationObserver(() => { lastMutation = Date.now(); });
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    const interval = setInterval(() => {
      const elapsedMs = Date.now() - start;
      const stable = Date.now() - lastMutation >= checkIntervalMs * 2;
      if (stable || elapsedMs >= maxWaitMs) {
        clearInterval(interval);
        observer.disconnect();
        resolve({ stable, elapsedMs });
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

if (typeof window !== 'undefined') {
  Object.assign(window, {
    showLiveBadge,
    clearLiveBadge,
    waitForStableDOM,
    inspectFormState,
    highlightAndSelect,
    selectChoice,
    advanceWithVisualFeedback,
    advanceOrConfirmStep
  });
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
    navigationIntent,
    advanceOrConfirmStep
  };
}
