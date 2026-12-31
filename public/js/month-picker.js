// Which month Budget and Entries show. It lives in ?month=, so a reload keeps it. This
// month comes with the page's own figures, any other from GET api/budget/month.
import { getJson } from './api.js';
import { el } from './dom.js';
import { icon } from './icons.js';
import { MONTH_RE, canStep, monthLabel, monthName, shiftMonth } from './month-nav.js';
import { button } from './parts.js';
import { param, redraw, setParams } from './router.js';

const STALE_MS = 60 * 1000;
const RETRY_MS = 15 * 1000;   // a month that never loaded is retried sooner

// A month's answer, kept a minute. The page is drawn again when it lands. A failed
// second try keeps the figures already on screen.
export function monthStore(pathOf) {
  const kept = new Map();      // month -> { at, data?, error? }
  const asked = new Set();
  const ask = async (month) => {
    if (asked.has(month)) return;
    asked.add(month);
    const old = kept.get(month)?.data;
    try {
      kept.set(month, { at: Date.now(), data: await getJson(pathOf(month)) });
    } catch (err) {
      console.warn(`${pathOf(month)} failed:`, err.message);
      kept.set(month, { at: Date.now(), data: old, error: err.message });
    } finally {
      asked.delete(month);
    }
    // The same figures again: leave the page alone.
    if (!old || JSON.stringify(old) !== JSON.stringify(kept.get(month).data)) redraw();
  };
  // { data, message }: message says why there is no data yet.
  const read = (month) => {
    const entry = kept.get(month);
    if (!entry || Date.now() - entry.at > (entry.data ? STALE_MS : RETRY_MS)) ask(month);
    if (entry?.data) return { data: entry.data, message: '' };
    return { data: null, message: entry?.error ? `Could not load: ${entry.error}` : 'Loading' };
  };
  // What is kept still shows, and is asked for again at the next drawing.
  read.expire = () => kept.forEach((entry, month) => kept.set(month, { ...entry, at: 0 }));
  return read;
}

export const pickedMonth = (data) => (MONTH_RE.test(param('month')) ? param('month') : data.month);

const budgetOf = monthStore(month => `api/budget/month?month=${encodeURIComponent(month)}`);
export const forgetMonths = budgetOf.expire;

// { month, isCurrent, isPast, totals, groups }, or a message instead of totals.
export function monthView(data) {
  const month = pickedMonth(data);
  const base = { month, isCurrent: month === data.month, isPast: month < data.month };
  if (base.isCurrent) return { ...base, totals: data.totals, groups: data.categoryGroups };
  const { data: view, message } = budgetOf(month);
  return view ? { ...base, totals: view.totals, groups: view.categoryGroups } : { ...base, groups: [], message };
}

function step(month, dir, bounds, pick) {
  const target = shiftMonth(month, dir);
  const open = canStep(month, dir, bounds);
  const b = el('button', 'icon-btn');
  b.type = 'button';
  b.dataset.key = dir < 0 ? 'month-prev' : 'month-next';
  b.setAttribute('aria-label', `${dir < 0 ? 'Previous' : 'Next'} month, ${monthLabel(target)}${open ? '' : ', none'}`);
  // aria-disabled, not disabled: a disabled button drops keyboard focus.
  b.setAttribute('aria-disabled', open ? 'false' : 'true');
  b.append(icon(dir < 0 ? 'back' : 'go'));
  b.addEventListener('click', () => { if (open) pick(target); });
  return b;
}

// The month's name between its two arrows. last: how far ahead it goes, the end of the
// budget when it is not given.
export function monthBar(data, { last } = {}) {
  const month = pickedMonth(data);
  const bounds = data.budgetBounds && { ...data.budgetBounds, ...(last ? { last } : {}) };
  const pick = (to) => {
    setParams({ month: to === data.month ? null : to });
    redraw();
  };
  const bar = el('div', 'month-bar');
  const name = el('p', 'month-name', monthLabel(month));
  name.setAttribute('role', 'status');
  bar.append(step(month, -1, bounds, pick), name, step(month, 1, bounds, pick));
  if (month !== data.month) bar.append(button(`Back to ${monthName(data.month)}`, { kind: 'plain', key: 'month-now', onClick: () => pick(data.month) }));
  return bar;
}
