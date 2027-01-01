// A month in one report: what came in and went out, and what stands out in it.
import { offBudgetNames } from '../../js/entries.js';
import { entryRow } from '../../js/entry-row.js';
import { money, wholeMoney } from '../../js/format.js';
import { NO_CATEGORY, groupIcon } from '../../js/groups.js';
import { datedIn } from '../../js/month-entries.js';
import { overspent } from '../../js/month-lines.js';
import { monthName } from '../../js/month-nav.js';
import { monthView } from '../../js/month-picker.js';
import { lead, note, panel, row } from '../../js/parts.js';
import { mask } from '../../js/privacy.js';
import { address } from '../../js/router.js';
import { reviewEntries } from '../../js/review-model.js';

// A phone gets what fits on it, a laptop the longer list.
const OVER = { phone: 3, laptop: 8 };
const LARGEST = { phone: 3, laptop: 6 };

const spentOf = (name, part) => row({ name, sub: `of ${wholeMoney(part.budgeted)}`, end: money(part.spent) });

function cashFlow({ totals, isCurrent }, data) {
  const expected = isCurrent && data.incomePrediction?.predicted;
  return panel('In and out',
    row({ name: 'Income', end: money(totals.income) }),
    expected > totals.income && row({ name: 'Income expected', sub: 'Average of 3 months', end: money(expected) }),
    ...(totals.discretionary
      ? [spentOf('Fixed costs', totals.base), spentOf('Day to day', totals.discretionary)]
      : [spentOf('Spent', totals)]));
}

export function report(data, _, { wide }) {
  const view = monthView(data);
  if (!view.totals) return [lead({ title: view.message })];
  const { totals, month } = view;
  const { entries, message } = datedIn(data, month);
  const { bare, bareSpent, doubles, largest } = reviewEntries(entries, offBudgetNames(data.accounts));
  const net = totals.income - totals.spent;
  const size = wide ? 'laptop' : 'phone';
  const entryLine = (t) => entryRow(data, t, { isDated: true, month });
  return [
    lead({ name: `${net < 0 ? 'Short' : 'Kept'} in ${monthName(month)}`, figure: money(Math.abs(net)), warn: net < 0, under: `${wholeMoney(totals.income)} in, ${wholeMoney(totals.spent)} out` }),
    cashFlow(view, data),
    panel('Over budget', overspent(view.groups).slice(0, OVER[size]).map(c => row({ mark: groupIcon(c.group), name: mask(c.name), end: `${money(-c.balance)} over`, tone: 'warn', to: address('budget', 'category', c.id) }))),
    panel('Largest entries', largest.slice(0, LARGEST[size]).map(entryLine)),
    panel('Paid twice?', doubles.flat().map(entryLine)),
    panel('', bare.length > 0 && row({ mark: groupIcon(NO_CATEGORY), name: mask(`${bare.length} without category`), end: money(bareSpent), to: `entries?${new URLSearchParams({ ...(view.isCurrent ? {} : { month }), group: NO_CATEGORY })}` })),
    message && note(message),
  ];
}
