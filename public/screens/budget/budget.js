// Budget: what is left this month, or in any other. A group opens to its categories, a
// category to its last months and its entries.
import { money, wholeMoney } from '../../js/format.js';
import { groupColor, groupIcon } from '../../js/groups.js';
import { icon } from '../../js/icons.js';
import { datedIn } from '../../js/month-entries.js';
import { monthLines, overspent, standing } from '../../js/month-lines.js';
import { monthBar, monthView } from '../../js/month-picker.js';
import { lead, note, panel, row } from '../../js/parts.js';
import { mask } from '../../js/privacy.js';
import { address } from '../../js/router.js';
import { assign, assignRow } from './assign.js';
import { fillCategory } from './category.js';
import { report } from './report.js';

const used = (x) => x.budgeted !== 0 || x.spent !== 0;
const ofBudget = (x) => `${wholeMoney(x.spent)} of ${wholeMoney(x.budgeted)}`;

function useOf(x, group) {
  if (!(x.budgeted > 0) && !(x.spent > 0)) return null;
  const color = groupColor(group);
  if (x.spent <= x.budgeted) return { share: x.spent / x.budgeted, color };
  // What earlier months left there pays for the rest: a full bar, and nothing past it.
  if (standing(x).is !== 'over') return { share: 1, color };
  return x.budgeted > 0 ? { share: 1, over: x.spent / x.budgeted - 1, color } : { share: 0, over: 1, color };
}

const END = {
  over: (cents) => ({ end: `${wholeMoney(cents)} over`, tone: 'warn' }),
  covered: () => ({ end: 'Covered', tone: 'quiet' }),
  left: (cents) => ({ end: wholeMoney(cents) }),
};

// What is left, or by how much it is over, and how much of it is used.
function line(x, { group, kind, mark }) {
  const { is, cents } = standing(x);
  return row({
    mark: mark && groupIcon(group), name: mask(x.name), sub: ofBudget(x.whole || x), ...END[is](cents), use: useOf(x, group),
    to: x.id === 'hidden' ? undefined : address('budget', kind, x.id),
  });
}

function monthLead({ budgeted, spent }, groups) {
  const isPast = spent > budgeted;
  const isCovered = isPast && !overspent(groups).length;
  return lead({
    name: isPast ? 'Over budget' : 'Left', figure: wholeMoney(Math.abs(budgeted - spent)), warn: isPast && !isCovered,
    under: `${wholeMoney(spent)} spent of ${wholeMoney(budgeted)}${isCovered ? ', covered' : ''}`,
  });
}

export function list(data) {
  const view = monthView(data);
  if (view.message) return [monthBar(data), note(view.message)];
  const lines = monthLines(view);
  if (!lines.length) return [monthBar(data), note('No budget yet')];
  const net = view.totals.income - view.totals.spent;
  return [
    monthBar(data), monthLead(view.totals, view.groups),
    panel('Over budget', overspent(view.groups).map(c => line(c, { group: c.group, kind: 'category', mark: true }))),
    panel('Groups', lines.filter(used).map(g => line(g, { group: g.name, kind: 'group', mark: true }))),
    panel('Not used', lines.filter(g => !used(g)).map(g => row({ mark: groupIcon(g.name), name: mask(g.name), to: address('budget', 'group', g.id) }))),
    panel('', assignRow(view), row({ mark: icon('entries'), name: 'Month report', end: `${wholeMoney(Math.abs(net))} ${net < 0 ? 'short' : 'kept'}`, to: 'budget/report/all' })),
  ];
}

// ── What a row opens ───────────────────────────────────────
const missing = (view) => [lead({ title: view.message || 'Not in this month' })];
const LEAD_WORD = { over: 'over', covered: 'covered', left: 'left' };

// The figure of a group or category: left, over, or how much more than this month's budget
// earlier months paid for.
function standingLead(x) {
  const { is, cents } = standing(x);
  return lead({ name: `${mask(x.name)}, ${LEAD_WORD[is]}`, figure: money(is === 'covered' ? x.spent - x.budgeted : cents), warn: is === 'over', under: ofBudget(x) });
}

function group(data, id) {
  const view = monthView(data);
  const g = view.groups.find(x => x.id === id);
  if (!g) return missing(view);
  const lineOf = (c) => line(c, { group: g.name, kind: 'category' });
  const isOver = (c) => standing(c).is === 'over';
  const inUse = g.categories.filter(used);
  return [
    standingLead(g),
    panel('Over budget', inUse.filter(isOver).map(lineOf)),
    panel('Categories', inUse.filter(c => !isOver(c)).map(lineOf)),
    panel('Not used', g.categories.filter(c => !used(c)).map(c => row({ name: mask(c.name), end: c.balance ? wholeMoney(c.balance) : '', to: address('budget', 'category', c.id) }))),
  ];
}

const groupWith = (view, id) => view.groups.find(g => g.categories.some(c => c.id === id));

function category(data, id, { wide }) {
  const view = monthView(data);
  const g = groupWith(view, id);
  if (!g) return missing(view);
  const c = g.categories.find(x => x.id === id);
  const known = new Set(datedIn(data, view.month).entries.map(t => t.id));
  return [
    standingLead(c),
    c.balance !== c.budgeted - c.spent && panel('', row({ name: 'With earlier months', end: money(c.balance), tone: c.balance < 0 ? 'warn' : '' })),
    fillCategory({ data, category: c, group: g.name, view, wide, known }),
  ];
}

export const rows = { group, category, assign, report };

export function first(data) {
  const view = monthView(data);
  const [worst] = overspent(view.groups);
  const top = worst ? groupWith(view, worst.id) : view.groups.find(used);
  return top ? ['group', top.id] : null;
}

export function up(data, kind, id) {
  const g = kind === 'category' && groupWith(monthView(data), id);
  return g ? ['group', g.id] : null;
}
