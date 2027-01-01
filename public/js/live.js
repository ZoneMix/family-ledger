// The api/budget payload: fetching it, keeping it fresh, and handing it to the page
// without interrupting someone who is typing or picking a category.
import { getText, send } from './api.js';
import { $ } from './dom.js';

// The server rebuilds every few minutes; 30 s keeps the page close behind a manual refresh
// without a round trip on every glance.
const REFRESH_MS = 30 * 1000;
const RETRY_MS = 10 * 1000;
// Lets a picker's own change handler finish before the held update lands.
const RELEASE_MS = 250;

let data = null;
let held = null;
let lastText = '';
let retryTimer = null;
let paint = async () => {};
let onRetry = () => load();
const holds = new Set();

export const getData = () => data;

// ── Holding updates ────────────────────────────────────────
// A redraw replaces the fields on the page, which closes an open picker and
// drops what is being typed. So it waits while one has focus or a sheet is
// open, and lands as soon as that ends.
const FIELDS = 'select, textarea, input';
const isBusy = () => holds.size > 0 || !!document.activeElement?.matches(FIELDS);

export const holdUpdates = (name) => holds.add(name);
export function releaseUpdates(name) {
  holds.delete(name);
  flushHeld();
}
function flushHeld() {
  if (!held || isBusy()) return;
  const next = held;
  held = null;
  apply(next);
}

async function apply(next) {
  if (isBusy()) {
    held = next;
    return;
  }
  held = null;
  hideError();
  data = next;
  await paint(next);
}

// ── Error banner ───────────────────────────────────────────
export function showError(message, { retry = load } = {}) {
  onRetry = retry;
  $('#error-banner-text').textContent = message;
  $('#error-banner').hidden = false;
}
export function hideError() {
  $('#error-banner').hidden = true;
}

// ── Loading ────────────────────────────────────────────────
export async function load() {
  clearTimeout(retryTimer);
  try {
    const text = await getText('api/budget');
    // Most polls bring the figures already on screen: leave the page alone.
    if (text === lastText) {
      hideError();
      flushHeld();   // WebKit sends no focusout when a redraw removes the field
      return;
    }
    await apply(JSON.parse(text));
    lastText = text;
  } catch (err) {
    console.warn('load failed:', err.message);
    showError(err.message === 'warming up' ? 'Starting up. Retrying shortly.' : `Could not load: ${err.message}`);
    retryTimer = setTimeout(load, RETRY_MS);
  }
}

// The fresh figures follow whether the server did it or was at it already, so reload. The
// answer is '' or what went wrong, for the control that asked; the caller says it where
// the person tapped.
async function postThenLoad(path, failure) {
  try {
    await send('POST', path);
    await load();
    return '';
  } catch (err) {
    console.warn(`${path} failed:`, err.message);
    return `${failure}: ${err.message}`;
  }
}

const running = new Set();
async function once(name, work) {
  if (running.has(name)) return '';
  running.add(name);
  try {
    return await work();
  } finally {
    running.delete(name);
  }
}
export const isRunning = (name) => running.has(name);
export const refreshFigures = () => once('refresh', () => postThenLoad('api/refresh', 'Could not refresh'));
export const syncBanks = () => once('sync', () => postThenLoad('api/sync', 'Bank sync failed'));

// draw(data) runs for every payload that is let through.
export function startLive(draw) {
  paint = draw;
  load();
  setInterval(load, REFRESH_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  document.addEventListener('focusout', () => setTimeout(flushHeld, RELEASE_MS));
  $('#error-retry').addEventListener('click', () => onRetry());
}
