// Small DOM and storage helpers.
export const $ = (sel, root = document) => root.querySelector(sel);

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
};

// Leaves the node alone when nothing changed, so a live region stays quiet.
export function setText(node, value) {
  if (node.textContent !== String(value)) node.textContent = value;
}

// A redraw replaces the rows, so keyboard focus is put back on the one with the same
// data-key, with the cursor where it was, or on the heading when that one is gone.
export function keepingFocus(root, draw) {
  const old = root.contains(document.activeElement) ? document.activeElement : null;
  const cursor = old?.matches('input[type="search"], input[type="text"]') ? [old.selectionStart, old.selectionEnd] : null;
  draw();
  if (!old || root.contains(document.activeElement)) return;
  const same = old.dataset.key && $(`[data-key="${CSS.escape(old.dataset.key)}"]`, root);
  same?.focus?.({ preventScroll: true });
  if (same && document.activeElement === same) {
    if (cursor) same.setSelectionRange(...cursor);
    return;
  }
  const heading = $('h1', root);
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export const svgEl = (tag, attrs) => {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
  return n;
};

// Guarded localStorage: private windows and blocked storage throw.
export function readStore(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch (err) {
    console.warn(`storage read failed for ${key}:`, err.message);
    return fallback;
  }
}

export function writeStore(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch (err) {
    console.warn(`storage write failed for ${key}:`, err.message);
  }
}

// Keyboard parity for non-button elements given role="button".
export function onActivate(node, handler) {
  node.addEventListener('click', handler);
  node.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    handler(e);
  });
}
