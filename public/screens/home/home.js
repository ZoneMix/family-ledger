// Home: what is left to spend, what needs doing, and the month behind it.
import { el } from '../../js/dom.js';
import { headline, money, wholeMoney } from '../../js/format.js';
import { OTHER, groupIcon } from '../../js/groups.js';
import { icon } from '../../js/icons.js';
import { leftToSpend, likelyByEnd, spendable } from '../../js/left-to-spend.js';
import { dayName, monthChart } from '../../js/month-chart.js';
import { monthName } from '../../js/month-nav.js';
import { groupsThrough } from '../../js/month-stack.js';
import { lead, meter, panel, row } from '../../js/parts.js';
import { mask } from '../../js/privacy.js';
import { sorted, todo, todoRow } from './todo.js';

const TODO_FIRST = 3;     // on a phone; the rest are one tap away

function leftNow(data) {
  const { budgeted, spent } = spendable(data.totals);
  if (!(budgeted > 0)) return lead({ name: 'Spent this month', figure: wholeMoney(spent), under: 'No budget set' });
  const s = leftToSpend({ budgeted, spent }, data.dayOfMonth, data.daysInMonth);
  const over = s.left < 0;
  const days = `${s.daysLeft} ${s.daysLeft === 1 ? 'day' : 'days'}`;
  return lead({
    name: over ? 'Over budget' : 'Left to spend', figure: wholeMoney(Math.abs(s.left)), warn: over,
    under: s.perDay > 0 ? `${wholeMoney(s.perDay)} a day for ${mask(days)}` : `${mask(days)} left`,
    children: meter({ share: spent / budgeted, over: over ? spent / budgeted - 1 : 0 }),
  });
}

function toDo({ open, aside }, wide) {
  const shown = wide || open.length <= TODO_FIRST + 1 ? open : open.slice(0, TODO_FIRST);
  const rest = open.length - shown.length;
  return panel(
    'To do',
    open.length ? shown.map(todoRow) : row({ mark: icon('done'), name: 'Nothing to do', to: 'home/todo/all' }),
    rest > 0 && row({ mark: icon('g-other'), name: mask(`${rest} more`), to: 'home/todo/all' }),
    open.length > 0 && !rest && aside.length > 0 && row({ mark: icon('g-other'), name: 'Put off', end: mask(aside.length), tone: 'quiet', to: 'home/todo/all' }),
  );
}

export const list = (data, { wide }) => [
  leftNow(data),
  toDo(sorted(data), wide),
  panel('', row({ mark: icon('budget'), name: `${monthName(data.month)} so far`, end: wholeMoney(spendable(data.totals).spent), to: 'home/month/now' })),
];

// ── The month so far ───────────────────────────────────────
const AGAINST_EVEN = { over: 'Over even spending', on: 'About even', under: 'Under even spending' };

// The groups of one day, with the entries that have no day in the drawing: dated later
// this month, or in a group hidden in Actual.
function spentOn(data, day, total) {
  if (!data.pace) return [];
  const isNow = day === data.pace.day;
  const groups = groupsThrough(data.pace).map(g => ({ name: g.name, cents: g.through[day - 1] }));
  const rest = isNow ? total - data.pace.cumulative.at(-1) : 0;
  return [...groups, { name: OTHER, cents: rest }].filter(g => g.cents).sort((a, b) => b.cents - a.cents);
}

// The figures of one day: today at rest, or the day picked in the drawing.
function dayFigures(data, picked) {
  const { dayOfMonth: today, daysInMonth, totals } = data;
  const { budgeted, spent: total } = spendable(totals);
  const day = picked ?? today;
  const isNow = day === today;
  const spent = isNow ? total : data.pace.cumulative[day - 1];
  const s = leftToSpend({ budgeted, spent }, day, daysInMonth);
  const likely = isNow && likelyByEnd({ totals, day, daysInMonth });
  return [
    lead({
      name: isNow ? (s.left < 0 ? 'Over budget' : 'Left to spend') : `${s.left < 0 ? 'Over' : 'Left'} on ${dayName(data.month, day)}`,
      figure: headline(Math.abs(s.left)), warn: s.left < 0, under: `${wholeMoney(spent)} spent of ${wholeMoney(budgeted)}`,
    }),
    [
      panel('Spent on', spentOn(data, day, total).map(p => row({ mark: groupIcon(p.name), name: mask(p.name), end: money(p.cents) }))),
      panel('Pace',
        s.pace && row({ name: AGAINST_EVEN[s.pace], sub: `Even is ${wholeMoney(Math.round((budgeted * day) / daysInMonth))}`, end: s.pace === 'on' ? '' : wholeMoney(s.gap) }),
        likely && row({ name: 'Likely by month end', end: wholeMoney(likely) })),
    ],
  ];
}

function month(data, _, { wide }) {
  const [head, below] = [el('div'), el('div')];
  const show = (picked) => {
    const [top, rest] = dayFigures(data, picked);
    head.replaceChildren(top);
    below.replaceChildren(...rest.filter(Boolean));
  };
  show(null);
  const drawn = wide && data.pace && monthChart({ ...data.pace, month: data.month, daysInMonth: data.daysInMonth, budgeted: spendable(data.totals).budgeted }, show);
  return [head, drawn, below];
}

export const rows = { todo, month };
export function first(data) {
  const { open } = sorted(data);
  return open.length ? ['todo', open[0].id] : ['month', 'now'];
}
