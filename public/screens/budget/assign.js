// The money of a month that has no category yet, and what came in.
import { money, wholeMoney } from '../../js/format.js';
import { icon } from '../../js/icons.js';
import { toBudgetStatus } from '../../js/month-nav.js';
import { monthView } from '../../js/month-picker.js';
import { lead, note, panel, row } from '../../js/parts.js';

// What a past month did not budget went on to the next one, so it is no loose money.
const wordFor = ({ isPast, totals }) => (isPast && totals.toBudget > 0 ? 'Carried forward' : toBudgetStatus(totals.toBudget));

export function assignRow(view) {
  const { toBudget } = view.totals;
  return row({ mark: icon('accounts'), name: wordFor(view), end: wholeMoney(Math.abs(toBudget)), tone: toBudget < 0 ? 'warn' : '', to: 'budget/assign/now' });
}

export function assign(data) {
  const view = monthView(data);
  if (!view.totals) return [lead({ title: view.message })];
  const { toBudget, income, budgeted } = view.totals;
  const expected = view.isCurrent && data.incomePrediction?.predicted;
  return [
    lead({ name: wordFor(view), figure: money(Math.abs(toBudget)), warn: toBudget < 0 }),
    panel('', row({ name: 'Income', end: money(income) }), expected > income && row({ name: 'Income expected', sub: 'Average of 3 months', end: money(expected) }), row({ name: 'Budgeted', end: money(budgeted) })),
    toBudget !== 0 && !view.isPast && note('Budget it in Actual'),
  ];
}
