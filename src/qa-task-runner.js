/**
 * QA Task Runner - Generalized Form & Questionnaire Automation Engine
 *
 * Provides reusable browser-side execution functions and visual workflow patterns
 * for QA engineers to automate:
 * - Multi-step wizards and registration funnels
 * - Dynamic surveys and questionnaire assessments
 * - Enterprise form filling with visual validation
 * - Modal confirmations and state progression
 *
 * Can be injected via Chrome DevTools MCP (evaluate_script) or test frameworks.
 */

'use strict';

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
  }).filter(q => q.options.length > 0 || q.questionText.length > 5);

  // Detect action buttons
  const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], a.btn'));
  const nextBtn = buttons.find(b => {
    const text = (b.innerText || b.value || '').toUpperCase();
    return text.includes('NEXT') || text.includes('AVANÇAR') || text.includes('PROXIMO') || text.includes('CONTINUE');
  });

  const submitBtn = buttons.find(b => {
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
 * Browser-injected function: Selects a choice by input ID or coordinates
 */
function selectChoice(inputId, coordinateX, coordinateY) {
  if (inputId) {
    const target = document.getElementById(inputId);
    if (target) {
      target.checked = true;
      target.dispatchEvent(new Event('input', { bubbles: true }));
      target.dispatchEvent(new Event('change', { bubbles: true }));
      target.click();
      return { ok: true, method: 'element_id', id: inputId };
    }
  }

  if (typeof coordinateX === 'number' && typeof coordinateY === 'number') {
    const target = document.elementFromPoint(coordinateX, coordinateY);
    if (target) {
      target.click();
      return { ok: true, method: 'coordinates', x: coordinateX, y: coordinateY, tag: target.tagName };
    }
  }

  return { ok: false, error: 'Could not resolve element to select' };
}

/**
 * Browser-injected function: Clicks Next or Submit button and confirms standard modals
 */
function advanceOrConfirmStep() {
  // 1. Check for open confirmation modal first
  const confirmBtn = document.querySelector(
    '.modal.show button.btn-primary, .modal.fade.in button.btn-primary, [role="dialog"] button.btn-primary, input[id^="id_yuiconfirmyes"]'
  );
  if (confirmBtn) {
    confirmBtn.click();
    return { status: 'modal_confirmed', label: confirmBtn.innerText || confirmBtn.value };
  }

  // 2. Look for explicit Next or Submit buttons
  const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], a.btn'));
  const targetBtn = buttons.find(b => {
    const text = (b.innerText || b.value || '').toUpperCase();
    return (
      text.includes('NEXT') ||
      text.includes('AVANÇAR') ||
      text.includes('SUBMIT') ||
      text.includes('ENVIAR') ||
      text.includes('FINISH')
    );
  });

  if (targetBtn) {
    targetBtn.click();
    return { status: 'button_clicked', label: (targetBtn.innerText || targetBtn.value).trim() };
  }

  return { status: 'no_target_found' };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    inspectFormState,
    selectChoice,
    advanceOrConfirmStep
  };
}
