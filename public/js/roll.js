// The figure at the top changes in place: each digit that differs rolls over to the new
// one, the rest stand still. The new text is on the page from the start, so a screen
// reader and a copy never meet a half-changed amount.
import { $, el } from './dom.js';
import { decimalMark } from './format.js';

const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROLL_MS = 380;
const STEP_MS = 30;
const EASE = 'cubic-bezier(0.22, 0.9, 0.24, 1)';
const DIGIT = /\p{Nd}/u;
// Written from the right, the digits do not stand in the order they are read in.
const FROM_THE_RIGHT = /[\p{Script=Arabic}\p{Script=Hebrew}\u200E\u200F\u061C]/u;

// What a figure says, or '' when it is covered, hidden or holds more than text.
function plainFigure(root) {
  const node = $('.lead .figure', root)?.firstChild;
  const text = node?.nodeType === Node.TEXT_NODE ? node.data : '';
  return DIGIT.test(text) && !text.includes('#') && !FROM_THE_RIGHT.test(text) ? text : '';
}

// Where the whole units end: at the decimal mark, or after the last digit. In '1.234 €'
// the point only groups, so the mark has to be the locale's own.
function unitsEnd(chars, mark) {
  const isDigit = (c) => DIGIT.test(c ?? '');
  const at = mark ? chars.findLastIndex((c, i) => c === mark && isDigit(chars[i - 1]) && isDigit(chars[i + 1])) : -1;
  return at >= 0 ? at : chars.findLastIndex(isDigit) + 1;
}

// [{ char, was }] for each character of the new text, lined up at the decimal mark, so
// hundreds change with hundreds. was is null where nothing changes. Pure.
export function changes(from, to, mark) {
  const [old, now] = [[...from], [...to]];
  const shift = unitsEnd(old, mark) - unitsEnd(now, mark);
  return now.map((char, i) => {
    const before = old[i + shift] ?? '';
    return { char, was: before === char || !DIGIT.test(char) ? null : before.replace(/\P{Nd}/u, '') };
  });
}

function cell({ char, was }, delay) {
  const box = el('span', 'roll-c');
  const now = el('span', '', char);
  box.append(now);
  if (was === null) return box;
  const timing = { duration: ROLL_MS, delay, easing: EASE, fill: 'both' };
  now.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], timing);
  const old = el('span', 'roll-was', was);
  old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }], timing);
  box.append(old);
  return box;
}

function rollFigure(root, from) {
  const to = plainFigure(root);
  if (!from || !to || from === to || isCalm() || document.hidden) return;
  const figure = $('.lead .figure', root);
  const over = el('span', 'roll');
  over.setAttribute('aria-hidden', 'true');
  let turn = 0;
  over.append(...changes(from, to, decimalMark()).map((c) => {
    if (c.was !== null) turn += 1;
    return cell(c, (turn - 1) * STEP_MS);
  }));
  if (!turn) return;
  figure.classList.add('is-rolling');
  figure.append(over);
  setTimeout(() => {
    over.remove();
    figure.classList.remove('is-rolling');
  }, ROLL_MS + turn * STEP_MS);
}

// Draws root again and rolls its figure from the old one. A month that is still loading has
// no figure, so the last one of the same screen is kept over it.
const last = new WeakMap();   // root -> { text, screen }
export function rolling(root, draw) {
  const kept = last.get(root);
  const from = $('.lead .figure', root) ? plainFigure(root) : kept?.screen === window.location.hash ? kept.text : '';
  draw();
  if ($('.lead .figure', root)) last.set(root, { text: plainFigure(root), screen: window.location.hash });
  rollFigure(root, from);
}
