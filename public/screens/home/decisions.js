// What needs a person, first what costs most to leave. Pure, no DOM and no masking.
//
// A decision: { id, cents, until, sig, ...what its screen needs }
//   until  how long "set aside" lasts: 'day', or 'change' (until sig differs)
//   sig    what it is about right now, so a new problem of the same kind comes back
import { offBudgetNames } from '../../js/entries.js';
import { overspent } from '../../js/month-lines.js';
import { reviewEntries } from '../../js/review-model.js';
import { bankTrouble, syncState } from '../../js/sync-state.js';

const sum = (list, of) => list.reduce((total, x) => total + of(x), 0);
const idsOf = (entries) => entries.map(t => t.id).sort().join();

function overbudgeted({ totals }) {
  if (!(totals.toBudget < 0)) return null;
  return { id: 'assigned', cents: -totals.toBudget, until: 'change', sig: String(totals.toBudget) };
}

function banks({ bankSync, accounts }, now) {
  if (!bankTrouble(bankSync)) return null;
  const { stuck, long, error } = syncState(bankSync, now);
  const feeds = stuck.map(f => ({ name: f.name, account: accounts.find(a => a.id === f.id || a.name === f.name) }));
  return { id: 'banks', cents: null, until: 'day', sig: stuck.map(f => f.name).join(), feeds, long, error };
}

// The same day and amount twice is often a payment that was entered twice.
function twice({ month }, entries, offBudget) {
  const { doubles } = reviewEntries(entries.filter(t => t.date.startsWith(month)), offBudget);
  if (!doubles.length) return null;
  return { id: 'twice', cents: sum(doubles, g => (g.length - 1) * -g[0].amount), until: 'change', sig: idsOf(doubles.flat()), doubles };
}

// One from before the month still needs its category on the 1st.
function file({ app }, entries, offBudget) {
  if (app.readOnly) return null;
  const bare = reviewEntries(entries, offBudget).bare.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  return bare.length > 0 && { id: 'file', cents: null, until: 'day', sig: idsOf(bare), entries: bare };
}

function over({ month, categoryGroups }) {
  const found = overspent(categoryGroups);
  if (!found.length) return null;
  return { id: 'over', cents: sum(found, c => -c.balance), until: 'change', sig: [month, ...found.map(c => c.id)].join(), found };
}

// entries: every entry of the month and the recent ones before it, already with the choices
// still being saved. In the order of what waiting costs: a budget that promises money
// nobody has, figures that are out of date, money that may have left twice, then the rest.
export function decisions(data, entries, now) {
  const offBudget = offBudgetNames(data.accounts);
  return [
    overbudgeted(data), banks(data, now), twice(data, entries, offBudget), file(data, entries, offBudget), over(data),
  ].filter(Boolean);
}
