/* ─────────────────────────────────────────────────────────────
   The Family Ledger — month-picker.js
   "Where It's Going" for any budget month: prev/next, a jump back
   to this month, and Budgeted / Spent / To Budget for the month
   shown. The current month renders from /api/budget; any other
   month comes from GET /api/budget/month?month=YYYY-MM. The choice
   lives in ?month= so pull-to-refresh keeps it.
   ───────────────────────────────────────────────────────────── */

import { el } from './util.js';
import {
  canStep, monthLabel, monthName, monthTense, parseMonthParam, shiftMonth,
  toBudgetStatus, urlForMonth,
} from './month-nav.js';

const STALE_MS = 60 * 1000;
const RETRY_MS = 15 * 1000;  // a month that never loaded is retried sooner
const TENSE_NOTE = {
  current: 'This month',
  past: 'Past month',
  future: 'Future month: budgets only, nothing spent yet',
};
// Spelled out (not built from the tone) so the dead-CSS audit can see them.
const TONE_CLASS = {
  over: 'month-summary__stat--over',
  left: 'month-summary__stat--left',
  even: '',
};

// null = follow the current month (it rolls over on its own at month end).
let selected = parseMonthParam(window.location.search);
// month -> { at, stamp, data?, error? }; stamp = the /api/budget updatedAt
// it was fetched under, so a server refresh (an edit, a sync) refetches it.
const views = new Map();
const inFlight = new Set();
// What the picker shows right now; read by its click handler.
let shown = null;            // { month, currentMonth, rerender }

function syncUrl(currentMonth) {
  const next = urlForMonth(window.location.href, selected, currentMonth);
  if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
}

// A 401 here only surfaces as an error line; the next /api/budget poll
// sends a signed-out session to the login page.
async function getMonthJson(month) {
  const res = await fetch(`/api/budget/month?month=${encodeURIComponent(month)}`, {
    cache: 'no-store',
    headers: { 'Accept': 'application/json' },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `http ${res.status}`);
  }
  return res.json();
}

async function fetchView(month, stamp, onDone) {
  if (inFlight.has(month)) return;
  inFlight.add(month);
  try {
    const data = await getMonthJson(month);
    views.set(month, { at: Date.now(), stamp, data });
  } catch (err) {
    console.warn(`budget month ${month} failed:`, err.message);
    // A failed refetch keeps the numbers already on screen; the error only
    // shows when there is nothing else to show.
    const prev = views.get(month);
    views.set(month, { at: Date.now(), stamp, data: prev && prev.data, error: err.message });
  } finally {
    inFlight.delete(month);
  }
  onDone();
}

function pick(next) {
  if (!shown) return;
  selected = next === shown.currentMonth ? null : next;
  syncUrl(shown.currentMonth);
  shown.rerender();
}

// Built once, then updated in place: focus stays on the button just used
// and the live label only speaks when the month actually changes.
function buildPicker(container) {
  const button = (cls, step) => {
    const b = el('button', cls);
    b.type = 'button';
    b.dataset.step = step;
    return b;
  };
  const row = el('div', 'month-picker__row');
  row.appendChild(button('month-picker__step month-picker__step--prev', '-1'));
  const label = el('h3', 'month-picker__label');
  label.tabIndex = -1;  // focus target after "jump", whose button then hides
  row.appendChild(label);
  row.appendChild(button('month-picker__step month-picker__step--next', '1'));
  container.appendChild(row);
  container.appendChild(el('p', 'month-picker__note'));
  container.appendChild(button('month-picker__jump', 'jump'));
  // Screen readers hear the month and its totals (or loading / failure) from
  // here. Text is only replaced when it changes, so the 30 s poll is silent.
  const live = el('p', 'month-picker__live');
  live.setAttribute('role', 'status');
  container.appendChild(live);

  container.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-step]');
    if (!b || !shown || b.getAttribute('aria-disabled') === 'true') return;
    if (b.dataset.step === 'jump') {
      pick(shown.currentMonth);
      label.focus();
      return;
    }
    pick(shiftMonth(shown.month, Number(b.dataset.step)));
  });
  container.dataset.ready = 'yes';
}

const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

function updateStep(btn, month, dir, bounds) {
  const target = shiftMonth(month, dir);
  const short = monthName(target).slice(0, 3);
  setText(btn, dir < 0 ? `‹ ${short}` : `${short} ›`);
  const open = canStep(month, dir, bounds);
  btn.setAttribute('aria-label',
    `${dir < 0 ? 'Previous' : 'Next'} month, ${monthLabel(target)}${open ? '' : ', no budget that far'}`);
  // aria-disabled, not disabled: a disabled button drops keyboard focus.
  btn.setAttribute('aria-disabled', open ? 'false' : 'true');
}

function announce(container, text) {
  const live = container && container.querySelector('.month-picker__live');
  if (live) setText(live, text);
}

function spokenTotals(month, totals, fmt) {
  const status = toBudgetStatus(totals.toBudget);
  return `${monthLabel(month)}: budgeted ${fmt(totals.budgeted)}, spent ${fmt(totals.spent)}, `
    + `to budget ${status.sign}${fmt(Math.abs(totals.toBudget || 0))}, ${status.label}.`;
}

function updatePicker(container, { month, currentMonth, bounds }) {
  if (!container.dataset.ready) buildPicker(container);
  updateStep(container.querySelector('.month-picker__step--prev'), month, -1, bounds);
  updateStep(container.querySelector('.month-picker__step--next'), month, 1, bounds);
  setText(container.querySelector('.month-picker__label'), monthLabel(month));
  const tense = monthTense(month, currentMonth);
  const note = container.querySelector('.month-picker__note');
  setText(note, TENSE_NOTE[tense]);
  note.className = `month-picker__note month-picker__note--${tense}`;
  const jump = container.querySelector('.month-picker__jump');
  setText(jump, `Jump to this month (${monthName(currentMonth)})`);
  jump.hidden = tense === 'current';
}

function stat(label, valueText, status) {
  const cell = el('div', 'month-summary__stat');
  if (status && TONE_CLASS[status.tone]) cell.classList.add(TONE_CLASS[status.tone]);
  cell.appendChild(el('span', 'month-summary__label', label));
  cell.appendChild(el('span', 'month-summary__value', valueText));
  if (status) cell.appendChild(el('span', 'month-summary__status', status.label));
  return cell;
}

// Amounts are integer cents; fmt() turns them into currency (and masks them
// in privacy mode).
function renderSummary(container, totals, fmt) {
  if (!totals) {
    container.replaceChildren();
    return;
  }
  const status = toBudgetStatus(totals.toBudget);
  container.replaceChildren(
    stat('Budgeted', fmt(totals.budgeted)),
    stat('Spent', fmt(totals.spent)),
    stat('To Budget', `${status.sign}${fmt(Math.abs(totals.toBudget || 0))}`, status),
  );
}

// Render the picker, the month summary and the category groups.
// opts: { data: the /api/budget payload, fmt, renderGroups(groups),
//         rerender(): run this again with the latest payload }
export function renderMonthSection({ data, fmt, renderGroups, rerender }) {
  const pickerEl = document.getElementById('month-picker');
  const summaryEl = document.getElementById('month-summary');
  const groupsEl = document.getElementById('groups-container');
  const currentMonth = data.month;
  if (selected === currentMonth) selected = null;
  syncUrl(currentMonth);

  const month = selected || currentMonth;
  const view = month === currentMonth ? null : views.get(month);
  const bounds = data.budgetBounds || (view && view.data && view.data.bounds) || null;
  shown = { month, currentMonth, rerender };
  if (pickerEl) updatePicker(pickerEl, { month, currentMonth, bounds });

  if (month === currentMonth) {
    if (summaryEl) renderSummary(summaryEl, data.totals, fmt);
    announce(pickerEl, spokenTotals(month, data.totals, fmt));
    renderGroups(data.categoryGroups || []);
    return;
  }
  const maxAge = view && !view.data ? RETRY_MS : STALE_MS;
  if (!view || view.stamp !== data.updatedAt || Date.now() - view.at > maxAge) {
    fetchView(month, data.updatedAt, rerender);
  }
  if (view && view.data) {
    if (summaryEl) renderSummary(summaryEl, view.data.totals, fmt);
    announce(pickerEl, spokenTotals(month, view.data.totals, fmt));
    renderGroups(view.data.categoryGroups || []);
    return;
  }
  const message = view && view.error
    ? `Could not load ${monthLabel(month)}: ${view.error}`
    : `Loading ${monthLabel(month)}…`;
  if (summaryEl) renderSummary(summaryEl, null, fmt);
  announce(pickerEl, message);
  groupsEl.replaceChildren(el('p', 'month-picker__message', message));
}
