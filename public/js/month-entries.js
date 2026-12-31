// Every entry this month, plus the recent ones from before it, once for the whole
// app: the things to do and Entries must count the same list. A past month is asked for
// when it is opened.
import { getJson } from './api.js';
import { withEdits } from './edits.js';
import { mergeEntries } from './entries.js';
import { monthStore } from './month-picker.js';

let month = null;
let problem = '';

// Runs before anything is drawn, so a count and the list behind it change together.
export async function loadMonth() {
  try {
    month = (await getJson('api/transactions/month')).transactions;
    problem = '';
  } catch (err) {
    console.warn('month entries failed:', err.message);
    problem = err.message;   // the recent entries still show, and so does what is here
  }
}

// Without the bookkeeping rows that config.json hides, with the categories just chosen.
function shown(data, entries) {
  const hidden = new Set(data.app.hiddenPayees);
  return withEdits(entries, data.updatedAt).filter(t => !hidden.has(t.payee));
}

// Newest first.
export const allEntries = (data) => shown(data, mergeEntries(month, data.recentTransactions));

const otherMonth = monthStore(ym => `api/transactions/month?month=${encodeURIComponent(ym)}`);

// After a split, which only the server can spell out.
export async function reloadEntries() {
  otherMonth.expire();
  await loadMonth();
}

// The entries of one month as { entries, message }. This month's list also holds the
// recent ones from before it: on the 1st, yesterday still matters.
export function entriesIn(data, ym) {
  if (ym === data.month) return { entries: allEntries(data), message: problem && `Month not loaded: ${problem}` };
  const { data: view, message } = otherMonth(ym);
  return { entries: shown(data, view?.transactions || []), message };
}

// Only the entries dated in that month.
export function datedIn(data, ym) {
  const { entries, message } = entriesIn(data, ym);
  return { entries: entries.filter(t => t.date.startsWith(ym)), message };
}
