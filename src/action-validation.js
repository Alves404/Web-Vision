'use strict';

const { navigationIntent } = require('./qa-task-runner');

function candidates(dom) {
  const items = Array.isArray(dom) ? dom : dom?.elements;
  return Array.isArray(items) ? items.filter(el => el && !el.disabled && !el.hidden) : [];
}

function tryFastPath(goal, dom) {
  const intent = navigationIntent(goal);
  if (!intent || intent === 'confirm') return null;
  const matches = candidates(dom).filter(el =>
    (el.tag === 'BUTTON' || /^(button|submit)$/i.test(el.type) || el.role === 'button') &&
    navigationIntent(el.text || el.aria || el.id) === intent
  );
  return matches.length === 1 ? matches[0] : null;
}

// Only accept a unique DOM target. Every explicit field must agree.
function validateAction(response, dom, goal = '') {
  const elements = candidates(dom);
  const raw = String(response || '').trim();
  const reject = reason => ({ target: null, confidence: 'none', reason });
  if (!raw || !elements.length || /\b(unknown|unsure|uncertain|none|abstain|not sure|cannot|não sei|not found)\b/i.test(raw)) {
    return reject('insufficient_evidence');
  }
  const evidence = [];
  let target;
  function accept(kind, matches) {
    if (matches.length !== 1 || (target && target !== matches[0]) || evidence.includes(kind)) return false;
    target = matches[0];
    evidence.push(kind);
    return true;
  }

  for (const field of raw.split('|')) {
    const value = field.trim();
    const id = value.match(/^id\s*:\s*["']?([^\s"']+)["']?$/i);
    const coords = value.match(/^(?:action:\s*)?(?:click\(\s*)?(?:x:\s*)?(\d+)\s*,\s*(?:y:\s*)?(\d+)\s*\)?$/i);
    if (id) {
      if (!accept('id', elements.filter(el => el.id === id[1]))) return reject('id_mismatch');
    } else if (coords) {
      const x = Number(coords[1]), y = Number(coords[2]);
      const hits = elements.filter(el =>
        Math.abs(el.x - x) <= (el.width || 24) / 2 &&
        Math.abs(el.y - y) <= (el.height || 24) / 2
      );
      if (!accept('bounds', hits)) return reject('coordinate_mismatch');
    } else {
      const label = value.replace(/^(?:choice:|choose |the best answer is |answer:)\s*/i, '')
        .replace(/^["']|["']$/g, '').trim().toLowerCase();
      const letter = label.match(/^(?:(?:option|choice|alternativa|opção|letra)\s+)?\(?([a-e])\)?[.]?$/);
      if (letter) {
        const prefix = new RegExp('^\\(?' + letter[1] + '[).:-]', 'i');
        let choices = elements.filter(el => prefix.test(el.text));
        const radios = elements.filter(el => el.type === 'radio');
        if (!choices.length && !elements.some(el => /^\(?[a-e][).:-]/i.test(el.text)) &&
            new Set(radios.map(el => el.name)).size === 1) {
          const index = letter[1].charCodeAt(0) - 97;
          choices = radios.slice(index, index + 1);
        }
        if (!accept('option', choices)) return reject('ambiguous_option');
      } else {
        const matches = elements.filter(el => {
          const text = String(el.text || el.aria || '').trim().toLowerCase();
          return label && (text === label || text.replace(/^\(?[a-e][).:-]\s*/, '') === label);
        });
        if (!accept('label', matches)) return reject('label_mismatch');
      }
    }
  }
  const intent = navigationIntent(goal);
  const actual = /^(radio|checkbox)$/.test(target.type || target.role)
    ? null : navigationIntent(target.text || target.aria || target.id);
  if (actual === 'confirm') return reject('use_dialog_runner');
  if ((intent || actual) && intent !== actual) return reject('intent_mismatch');
  return { target, confidence: evidence.length > 1 ? 'corroborated' : 'single', evidence };
}

function matchDomCandidate(response, dom) {
  return validateAction(response, dom).target;
}

module.exports = { tryFastPath, validateAction, matchDomCandidate };
