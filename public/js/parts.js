// The shared parts, one builder each, styled by css/parts.css. A screen is a lead (one
// figure), then panels of rows. Text passed in is already masked (js/format.js,
// js/privacy.js).
import { el } from './dom.js';
import { icon } from './icons.js';

const some = (list) => list.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false && c !== '');
const put = (node, ...content) => {
  node.append(...some(content));
  return node;
};

// ── The lead ───────────────────────────────────────────────
// name over the figure, under it one short line. title stands where there is no figure.
export function lead({ name, figure, title, under, warn, children }) {
  const box = el('header', 'lead');
  if (title) box.append(el('h1', 'title', title));
  if (name) box.append(el('h1', 'lead-name', name));
  if (figure) box.append(put(el('p', `figure${warn ? ' warn' : ''}`), figure));
  if (under) box.append(el('p', 'lead-under num', under));
  return put(box, children);
}

// ── Rows ───────────────────────────────────────────────────
// The address of the row that is open beside the list, on a laptop.
let lit = '';
export const setLit = (address) => { lit = address; };

// The icon on a soft square of its own color.
function chip(mark) {
  const box = el('span', 'chip');
  box.style.color = mark.style.color || 'var(--blue)';
  box.append(mark);
  return box;
}

// How much of something is used: share 0 to 1. over adds the part past the end.
export function meter({ share, color = 'var(--blue-mid)', over = 0 }) {
  const box = el('span', 'meter');
  const total = 1 + Math.max(0, over);
  const part = (cls, size, background) => {
    const p = el('span', cls);
    p.style.width = `${(100 * size) / total}%`;
    if (background) p.style.background = background;
    return p;
  };
  box.append(part('', Math.max(0, Math.min(1, share)), color));
  if (over > 0) box.append(part('meter-over', over));
  return box;
}

// One line. to: an address without '#/', which makes it a link. onClick makes it a
// button. mark: an icon. use: a meter() spec. key: keeps focus across a redraw.
export function row({ mark, name, sub, end, tone = '', to, onClick, use, key }) {
  const node = el(to ? 'a' : onClick ? 'button' : 'div', 'row');
  if (to) {
    node.href = `#/${to}`;
    if (to === lit) node.setAttribute('aria-current', 'true');
  }
  if (onClick) {
    node.type = 'button';
    node.addEventListener('click', onClick);
  }
  if (key || to) node.dataset.key = key || to;
  if (mark) node.append(chip(mark));
  const main = el('span', 'row-main');
  main.append(put(el('span', 'row-t'), name));
  if (sub) main.append(put(el('span', 'row-s'), sub));
  if (use) main.append(meter(use));
  node.append(main);
  if (end) {
    const right = el('span', 'row-end');
    right.append(put(el('span', tone), end));
    node.append(right);
  } else if (to || onClick) node.append(icon('go', 'go'));
  return node;
}

// Rows that belong together, on one panel, named when the name says something. Null
// when there are none, so a screen can list every panel it may have.
export function panel(title, ...rows) {
  const shown = some(rows);
  return shown.length ? block(title, put(el('div', 'panel'), shown)) : null;
}

// A drawing or other free content, named like a panel.
export function block(title, ...children) {
  const box = el('section', 'part');
  if (title) box.append(put(el('h2', 'part-h'), title));
  return put(box, children);
}

export const note = (text, tone = 'quiet') => el('p', `note ${tone}`, text);

// ── Controls ───────────────────────────────────────────────
const KINDS = { main: 'btn is-main', plain: 'btn is-plain', back: 'btn is-back' };

// kind: 'main' (one a screen at most), 'plain', 'back', or none.
export function button(text, { kind, href, onClick, busy = false, key } = {}) {
  const b = el(href ? 'a' : 'button', KINDS[kind] || 'btn', text);
  if (href) b.href = href;
  else b.type = 'button';
  if (key) b.dataset.key = key;
  // aria-disabled, not disabled: a disabled button drops keyboard focus.
  if (busy) b.setAttribute('aria-disabled', 'true');
  if (onClick) b.addEventListener('click', () => { if (!busy) onClick(); });
  return b;
}

export function iconButton(name, label, onClick) {
  const b = el('button', 'icon-btn');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.append(icon(name));
  b.addEventListener('click', onClick);
  return b;
}

export const acts = (...nodes) => (some(nodes).length ? put(el('div', 'acts'), nodes) : null);
