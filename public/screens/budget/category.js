// A category's last months and its entries, from GET api/categories/:id/activity. The
// parts of a split entry are in there too, which the month's own list leaves out.
import { withActivity } from '../../js/category-activity.js';
import { el } from '../../js/dom.js';
import { amountOf, entryAddress, payeeOf } from '../../js/entry-row.js';
import { shortDate, wholeMoney } from '../../js/format.js';
import { groupColor } from '../../js/groups.js';
import { monthShort } from '../../js/month-nav.js';
import { block, note, panel, row } from '../../js/parts.js';
import { valueBars } from '../../js/value-bars.js';

function lastMonths(months, group, isCurrent) {
  const items = months.map((m, i) => ({
    name: monthShort(m.ym), value: m.spent, text: wholeMoney(m.spent), limit: m.budgeted, isSoFar: isCurrent && i === months.length - 1,
  }));
  return block('Last months, budget as a line', valueBars(items, { label: 'Spent a month', color: groupColor(group) }));
}

// Only an entry of the month's own list has a screen: a part of a split has none.
const entryLine = (t, data, view, known) => row({
  name: payeeOf(t), sub: shortDate(t.date), end: amountOf(t), tone: t.amount > 0 ? 'good' : '', to: known.has(t.id) ? entryAddress(t, data, view.month) : undefined,
});

function activityOf({ history, transactions }, { data, group, view, wide, known }) {
  const before = history.slice(0, -1);
  const usual = before.length && Math.round(before.reduce((sum, m) => sum + m.spent, 0) / before.length);
  return [
    wide && history.length > 1 && lastMonths(history, group, view.isCurrent),
    before.length > 0 && panel('', row({ name: 'Usual month', end: wholeMoney(usual) })),
    transactions.length ? panel('Entries', transactions.map(t => entryLine(t, data, view, known))) : note('No entries yet'),
  ].filter(Boolean);
}

// spec: { data, category, group, view, wide, known }. known: the ids Entries can open.
export function fillCategory(spec) {
  const box = el('div');
  withActivity(box, spec.view.month, spec.category.id, (entry) => {
    if (!entry) box.replaceChildren(note('Loading'));
    else if (entry.error) box.replaceChildren(note(`Could not load entries: ${entry.error}`, 'warn'));
    else box.replaceChildren(...activityOf(entry.data, spec));
  });
  return box;
}
