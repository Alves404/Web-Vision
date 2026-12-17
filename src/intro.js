'use strict';

// Keep the highlights distinct even in terminals limited to 16 colors.
function introPalette(depth) {
  function ink(rgb, index, basic) {
    if (depth >= 24) return `\x1b[38;2;${rgb}m`;
    if (depth >= 8) return `\x1b[38;5;${index}m`;
    return depth >= 4 ? `\x1b[${basic}m` : '';
  }

  const copper = ink('180;81;19', 130, 33);
  const orange = ink('255;118;10', 208, 33);
  const amber = ink('255;168;18', 214, 93);
  const gold = ink('255;214;70', 221, 93);
  const ivory = ink('255;237;185', 229, 37);
  const white = ink('255;255;255', 231, 97);
  return { copper, orange, amber, gold, ivory, white, logo: [ivory, gold, amber, orange, orange] };
}

// Terminal cells are roughly twice as tall as they are wide. Spaces inside
// the iris form the pupil. The two white reflections travel with the gaze.
const IRIS = String.raw`
      .-=======-.
    .#%\\!|!|!//%#.
  .#%\*\!+:*:+!/*/%#.
 .#%*\#@@====-+//*+%#.
 #%*+-@@@     =-:*+*%#
|%*=-:. o      :-==+*%|
 #%+*:-        -:*+*%#
 '#%*/+*-.  .-*+\\*%#'
  '#%/*/!+===+!\*+%#'
    '#%//!|!|!\\%#'
      '-=======-'`.slice(1).split('\n');

function irisInk(ch, colors) {
  if ('@o'.includes(ch)) return colors.white;
  if ('%#'.includes(ch)) return colors.copper;
  if ('*/\\|'.includes(ch)) return colors.gold;
  if ('!:+'.includes(ch)) return colors.amber;
  return colors.orange;
}

function drawEye(width, height, colors, open, gaze, shrink = 0) {
  const rows = Array.from({ length: height }, () => Array(width).fill(' '));
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  const scale = height / 16;

  const radius = Math.round(25 - 21 * shrink);
  for (let dx = -radius; dx <= radius; dx++) {
    const x = cx + dx;
    const t = dx / radius;
    const arc = (1 - t * t) * scale;
    // The corners stay fixed. The upper lid travels farther than the lower one.
    const closed = cy + (t * scale + 3.15 * arc) * (1 - shrink);
    const top = closed - open * arc * (7.9 + 0.15 * t);
    const bottom = closed + open * arc * (1.95 - 0.8 * t);
    const upper = Math.round(top);
    const lower = Math.round(bottom);

    for (let y = upper + 1; y < lower; y++) {
      const line = IRIS[5 + Math.round((y - cy) / scale)];
      const i = 11 + Math.round((dx - gaze) / scale);
      if (line && i >= line.search(/\S/) && i < line.length) {
        const ch = line[i];
        if (ch !== ' ') rows[y][x] = irisInk(ch, colors) + ch;
      } else if (t > 0.83) {
        rows[y][x] = colors.orange + ':';
      } else if (y - top < 1.8 || (Math.abs(t) > 0.72 && bottom - y < 1.6)) {
        rows[y][x] = colors.ivory + '.';
      }
    }

    // Choose high or low punctuation to trace curves between text rows.
    function trace(y, glyphs, color) {
      const row = Math.round(y);
      const index = Math.floor((y - row + 0.5) * glyphs.length);
      rows[row][x] = color + glyphs[index];
    }

    if (height >= 14 && open > 0.15 && Math.abs(t) < 0.86) {
      trace(top - 2.35 * arc, "'-._", colors.copper);
    }
    if (height >= 14 && open > 0.4 && t > -0.68 && t < 0.44) {
      trace(bottom + 1.45 * arc, "'-._", colors.copper);
    }
    trace(bottom, "'-=-_", colors.ivory);
    trace(top, '+*##=', shrink ? colors.gold : colors.amber);
    if (!shrink && dx % 3 === 0 && dx <= 9) {
      const lash = dx < -6 ? x - 1 : x;
      if (open > 0.45) {
        const stroke = dx < -6 ? '\\' : dx > 3 ? '/' : "'";
        rows[upper - 1][lash] = colors.orange + stroke;
      } else if (open < 0.1) {
        rows[upper + 1][lash] = colors.orange + (dx < -6 ? '/' : "'");
      }
    }
  }
  return rows.map(row => row.join('').trimEnd());
}

function* introFrames(logo, width, colors, height = 16) {
  // Open, shift focus, blink quickly, then close into the wordmark.
  for (const [open, gaze, ms] of [
    [0, -3, 80], [0.15, -3, 28], [0.41, -3, 28], [0.72, -3, 30], [0.91, -3, 38],
    [1, -3, 165], [1, -2, 25], [1, -1, 25], [1, 0, 230],
    [0.8, 0, 24], [0.45, 0, 24], [0.14, 0, 24], [0, 0, 55],
    [0.2, 0, 28], [0.53, 0, 28], [0.82, 0, 32], [0.96, 0, 40], [1, 0, 320],
    [0.87, 0, 30], [0.58, 0, 30], [0.27, 0, 30], [0, 0, 60]
  ]) {
    yield { rows: drawEye(width, height, colors, open, gaze), ms };
  }

  for (const shrink of [0.24, 0.52, 0.8, 1]) {
    yield { rows: drawEye(width, height, colors, 0, 0, shrink), ms: 30 };
  }

  const mid = Math.floor(width / 2);
  const top = Math.floor(height / 2) - Math.floor(logo.length / 2);
  for (let radius = 4; radius < mid + 5; radius += 5) {
    const rows = Array(height).fill('');
    const start = Math.max(0, mid - radius);
    logo.forEach((line, i) => {
      const centered = ' '.repeat(Math.floor((width - line.length) / 2)) + line;
      rows[top + i] = ' '.repeat(start) + colors.logo[i] + centered.slice(start, mid + radius + 1);
    });
    yield { rows, ms: radius >= mid ? 240 : 38 };
  }
}

module.exports = { introFrames, introPalette };
