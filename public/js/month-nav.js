/* ─────────────────────────────────────────────────────────────
   The Family Ledger — month-nav.js
   Pure month arithmetic for the month picker (no DOM), shared by
   js/month-picker.js and the node tests.
   ───────────────────────────────────────────────────────────── */

export const MONTH_PARAM = 'month';
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// A ?month= value, or null when absent or malformed.
export function parseMonthParam(search) {
  const value = new URLSearchParams(search || '').get(MONTH_PARAM);
  return value && MONTH_RE.test(value) ? value : null;
}

// 'YYYY-MM' moved by n months (negative steps back), across year ends.
export function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

export const monthName = (ym) => MONTH_NAMES[Number(ym.slice(5, 7)) - 1];
export const monthLabel = (ym) => `${monthName(ym)} ${ym.slice(0, 4)}`;

// Where a month sits relative to today's month.
export function monthTense(ym, currentMonth) {
  if (ym === currentMonth) return 'current';
  return ym < currentMonth ? 'past' : 'future';
}

// Can the picker step one month in `dir` (-1 or +1)? Unknown bounds allow it;
// the server answers 404 past either end.
export function canStep(ym, dir, bounds) {
  if (!bounds) return true;
  const next = shiftMonth(ym, dir);
  return next >= bounds.first && next <= bounds.last;
}

// The page URL with ?month= set, or removed for the current month so the
// default address stays clean. Other params and the hash are kept.
export function urlForMonth(href, month, currentMonth) {
  const url = new URL(href);
  if (month && month !== currentMonth) url.searchParams.set(MONTH_PARAM, month);
  else url.searchParams.delete(MONTH_PARAM);
  return url.toString();
}

// To Budget state in words and a sign, never by color alone. Cents in,
// Actual's own wording out: negative is "Overbudgeted".
export function toBudgetStatus(cents) {
  const v = cents || 0;
  if (v < 0) return { tone: 'over', sign: '−', label: 'Overbudgeted' };
  if (v > 0) return { tone: 'left', sign: '', label: 'Left to budget' };
  return { tone: 'even', sign: '', label: 'Every dollar budgeted' };
}
