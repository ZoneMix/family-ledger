// Accounts: whether the banks are up to date and what can be done about it, then the
// balances by kind. An account opens to its entries.
import { contextOf, entryRow } from '../../js/entry-row.js';
import { momentText, money, wholeMoney } from '../../js/format.js';
import { icon } from '../../js/icons.js';
import { isRunning, refreshFigures } from '../../js/live.js';
import { entriesIn } from '../../js/month-entries.js';
import { lead, note, panel, row } from '../../js/parts.js';
import { maskName } from '../../js/privacy.js';
import { address, redraw } from '../../js/router.js';
import { syncNow, syncProblem } from '../../js/sync-control.js';
import { syncState } from '../../js/sync-state.js';
import { liquid, sorted } from './account-kinds.js';

let refreshError = '';
async function refresh() {
  refreshError = '';
  const done = refreshFigures();
  redraw();
  refreshError = await done;
  redraw();
}

function updates(data) {
  const s = syncState(data.bankSync, Date.now());
  const act = (name, what, onClick) => (isRunning(name) ? { end: `${what}ing`, tone: 'quiet', key: name } : { end: `${what} now`, tone: 'link', key: name, onClick });
  return [
    panel('Updates',
      row({ mark: icon(s.isOk ? 'done' : 'bank-off', s.isOk ? '' : 'warn'), name: 'Banks', sub: s.long, ...(data.app.readOnly ? {} : act('sync', 'Sync', syncNow)) }),
      row({ mark: icon('g-subscriptions'), name: 'Figures', sub: `Updated ${momentText(data.updatedAt)}`, ...act('refresh', 'Refresh', refresh) }),
      s.stuck.map(f => row({ mark: icon('bank-off', 'warn'), name: maskName(f.name), end: 'Not updating', tone: 'quiet' }))),
    syncProblem(), refreshError && note(refreshError, 'warn'), s.error && note(maskName(s.error), 'warn'),
  ];
}

const sum = (list) => list.reduce((total, a) => total + a.balance, 0);

export function list(data) {
  const kinds = sorted(data.accounts);
  const late = new Set(syncState(data.bankSync, Date.now()).stuck.map(f => f.name));
  const kind = (title, all) => panel(`${title}, ${wholeMoney(sum(all))}`, all.map(a => row({
    name: maskName(a.name), sub: late.has(a.name) && 'May be out of date', end: wholeMoney(a.balance), to: address('accounts', 'account', a.id),
  })));
  const { cents, hasMortgage } = liquid(data.accounts);
  return [
    lead({ name: 'Liquid', figure: wholeMoney(cents), under: hasMortgage ? 'All but the mortgage' : 'All accounts' }),
    ...updates(data),
    kind('Cash', kinds.cash), kind('Cards', kinds.cards), kind('Off budget', kinds.off),
  ];
}

function account(data, id) {
  const a = data.accounts.find(x => x.id === id);
  if (!a) return [lead({ title: 'Account not found' })];
  const context = contextOf(data);
  const own = entriesIn(data, data.month).entries.filter(t => t.account === a.name);
  return [
    lead({ name: maskName(a.name), figure: money(a.balance) }),
    own.length ? panel('Entries', own.map(t => entryRow(data, t, { context, isDated: true }))) : note('No entries this month'),
  ];
}

export const rows = { account };
export function first(data) {
  const { cash, cards, off } = sorted(data.accounts);
  const [top] = [...cash, ...cards, ...off];
  return top ? ['account', top.id] : null;
}
