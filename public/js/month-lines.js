// What Budget lists for a month: its groups and categories, how each one stands, and
// whole amounts that still add up. Pure, cents.

const UNIT = 100;
const HIDDEN = { id: 'hidden', name: 'Hidden groups', categories: [], balance: 0 };

const sum = (groups, key) => groups.reduce((total, g) => total + g[key], 0);

// Cents to whole units, still in cents, that come to the rounded total: each is
// rounded down, then the largest fractions go up until the sum is right.
export function wholeParts(cents) {
  const down = cents.map(c => Math.floor(c / UNIT));
  const short = Math.round(cents.reduce((a, b) => a + b, 0) / UNIT) - down.reduce((a, b) => a + b, 0);
  const up = new Set(cents.map((c, i) => [c - UNIT * down[i], i]).sort((a, b) => b[0] - a[0]).slice(0, short).map(([, i]) => i));
  return down.map((d, i) => UNIT * (d + (up.has(i) ? 1 : 0)));
}

// How a group or category stands. 'over' is Actual's own overspending: less than nothing is
// in the envelope. Spending past this month's budget out of what earlier months left there
// is 'covered'. cents: how much is left, or missing.
export function standing(x) {
  const { budgeted, spent } = x.whole || x;
  if (x.balance < 0) return { is: 'over', cents: -x.balance };
  if (x.spent > x.budgeted) return { is: 'covered', cents: 0 };
  // The cents decide: rounding never leaves an amount on a line that is used up.
  return { is: 'left', cents: x.spent === x.budgeted ? 0 : Math.max(0, budgeted - spent) };
}

// The groups, each with whole: its two figures as the list shows them, so the column adds
// up to the figure over it. A group hidden in Actual still counts there, so what the
// listed groups leave unexplained gets a line of its own.
export function monthLines({ groups, totals }) {
  const hidden = { ...HIDDEN, budgeted: totals.budgeted - sum(groups, 'budgeted'), spent: totals.spent - sum(groups, 'spent') };
  const all = hidden.budgeted || hidden.spent ? [...groups, hidden] : groups;
  const [budgeted, spent] = ['budgeted', 'spent'].map(key => wholeParts(all.map(g => g[key])));
  return all.map((g, i) => ({ ...g, whole: { budgeted: budgeted[i], spent: spent[i] } }));
}

// Every overspent category, the worst first, with the name of its group. A category that
// Actual itself carries below zero, by less than a unit, is rounding.
export function overspent(groups) {
  return groups.flatMap(g => g.categories.map(c => ({ ...c, group: g.name })))
    .filter(c => c.balance <= -UNIT).sort((a, b) => a.balance - b.balance);
}
