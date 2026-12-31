// Months as 'YYYY-MM', their names, and how far the picker goes. Pure.
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// All three take a month or a whole date.
export const monthName = (ym) => MONTHS[Number(ym.slice(5, 7)) - 1];
export const monthShort = (ym) => monthName(ym).slice(0, 3);
export const monthLabel = (ym) => `${monthName(ym)} ${ym.slice(0, 4)}`;

// 'YYYY-MM' moved by n months (negative steps back), across year ends.
export function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

// Can the picker step one month in `dir` (-1 or +1)? Unknown bounds allow it;
// the server answers 404 past either end.
export function canStep(ym, dir, bounds) {
  if (!bounds) return true;
  const next = shiftMonth(ym, dir);
  return next >= bounds.first && next <= bounds.last;
}

// Money without a job, in words, with Actual's own name for less than none.
export function toBudgetStatus(cents) {
  if (cents < 0) return 'Overbudgeted';
  return cents > 0 ? 'Left to budget' : 'All budgeted';
}
