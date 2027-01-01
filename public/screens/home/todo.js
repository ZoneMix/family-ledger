// Each thing to do on a screen of its own: just enough to decide, and the way to settle it.
import { amountOf, payeeOf } from '../../js/entry-row.js';
import { money, shortDate, wholeMoney } from '../../js/format.js';
import { groupIcon } from '../../js/groups.js';
import { icon } from '../../js/icons.js';
import { isRunning } from '../../js/live.js';
import { allEntries } from '../../js/month-entries.js';
import { acts, button, lead, note, panel, row } from '../../js/parts.js';
import { categoryPanels, resetPicking } from '../../js/pick-category.js';
import { mask, maskName } from '../../js/privacy.js';
import { address, go, redraw } from '../../js/router.js';
import { syncNow, syncProblem } from '../../js/sync-control.js';
import { decisions } from './decisions.js';
import { bringBack, setAside, sortAside } from './set-aside.js';

const LATER = { day: 'Not today', change: 'Leave it' };
const MARK = { assigned: 'budget', banks: 'bank-off', twice: 'twice', file: 'entries', over: 'budget' };

const todayOf = (d) => `${d.month}-${String(d.dayOfMonth).padStart(2, '0')}`;
export const sorted = (data) => sortAside(decisions(data, allEntries(data), Date.now()), todayOf(data));

const count = (n, one, many) => mask(`${n} ${n === 1 ? one : many}`);
const WORDS = {
  assigned: () => 'Budgeted too much',
  banks: (d) => (d.feeds.length ? `Fix ${count(d.feeds.length, 'bank', 'banks')}` : 'Fix bank sync'),
  twice: () => 'Check a double charge',
  file: (d) => `File ${count(d.entries.length, 'entry', 'entries')}`,
  over: () => 'Look at overspending',
};

// What a row says under its name: an amount or a name, never a bare count again.
const HINT = {
  assigned: (d) => wholeMoney(d.cents),
  banks: (d) => (d.feeds.length ? d.feeds.map(f => maskName(f.name)).join(', ') : d.long),
  twice: (d) => wholeMoney(d.cents),
  file: (d) => `Largest ${wholeMoney(Math.abs(d.entries[0].amount))}, ${payeeOf(d.entries[0])}`,
  over: (d) => `${wholeMoney(d.cents)} over`,
};

export const todoRow = (d) => row({ mark: icon(MARK[d.id]), name: WORDS[d.id](d), sub: HINT[d.id](d), to: address('home', 'todo', d.id) });

// ── What each one opens to ─────────────────────────────────
const assigned = (d) => [
  lead({ name: 'Budgeted past income', figure: money(d.cents), warn: true }),
  note('Change it in Actual'),
  acts(button('Open budget', { kind: 'main', href: '#/budget/assign/now' })),
];

function banks(d, data) {
  const busy = isRunning('sync');
  return [
    lead({ title: d.feeds.length ? 'Banks not updating' : 'Bank sync failed', under: d.long }),
    syncProblem(), d.error && note(maskName(d.error), 'warn'),
    panel('', d.feeds.map(f => row({ mark: icon('bank-off', 'warn'), name: maskName(f.name), sub: 'Balance may be old', end: f.account ? money(f.account.balance) : '' }))),
    acts(!data.app.readOnly && button(busy ? 'Syncing' : 'Sync now', { kind: 'main', busy, onClick: syncNow, key: 'sync' }), button('See accounts', { href: '#/accounts' })),
  ];
}

const twice = (d) => [
  lead({ name: 'Paid twice?', figure: money(d.cents) }),
  panel('', d.doubles.flat().map(t => row({ name: payeeOf(t), sub: `${shortDate(t.date)}, ${maskName(t.account)}`, end: amountOf(t), to: address('entries', 'entry', t.id) }))),
];

// The entry on screen stays until it is filed or skipped, whatever new figures bring.
let current = '';
let skipped = [];
function file(d, data) {
  const t = d.entries.find(x => x.id === current) || d.entries.find(x => !skipped.includes(x.id)) || d.entries[0];
  current = t.id;
  const skip = () => {
    skipped = [...skipped.filter(id => id !== t.id), t.id].slice(-(d.entries.length - 1));
    current = '';
    resetPicking();
    redraw();
  };
  return [
    lead({ name: payeeOf(t), figure: money(Math.abs(t.amount)), under: [`${shortDate(t.date)}${t.amount > 0 ? ', money in' : ''}`, maskName(t.account)].join(', ') }),
    ...categoryPanels(t, data),
    acts(d.entries.length > 1 && button('Skip', { kind: 'plain', onClick: skip, key: 'skip' })),
  ];
}

const over = (d) => [
  lead({ name: 'Over budget', figure: money(d.cents), warn: true }),
  panel('', d.found.map(c => row({ mark: groupIcon(c.group), name: mask(c.name), sub: `${wholeMoney(c.spent)} of ${wholeMoney(c.budgeted)}`, end: money(-c.balance), to: address('budget', 'category', c.id) }))),
];

const BODY = { assigned, banks, twice, file, over };

// Everything to do, and what was put off with a way to bring it back.
function all(data) {
  const { open, aside } = sorted(data);
  return [
    lead({ title: open.length ? 'To do' : 'Nothing to do' }),
    panel('', open.map(todoRow)),
    panel('Put off', aside.map(d => row({ mark: icon(MARK[d.id]), name: WORDS[d.id](d), end: 'Bring back', tone: 'link', key: `aside-${d.id}`, onClick: () => { bringBack(d); redraw(); } }))),
  ];
}

export function todo(data, id) {
  if (id === 'all') return all(data);
  const d = sorted(data).open.find(x => x.id === id);
  if (!d) return [lead({ title: 'Done' }), acts(button('See what is left', { href: '#/home/todo/all' }))];
  const putOff = () => { setAside(d, todayOf(data)); go('home'); };
  return [...BODY[id](d, data), acts(button(LATER[d.until], { kind: 'plain', onClick: putOff, key: 'later' }))];
}
