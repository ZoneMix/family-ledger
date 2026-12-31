// Entries: a month's, newest first by day, cut down by what is typed (?q=) and by one
// group (?group=). An entry opens to its category, its account and a way to split it.
import { el } from '../../js/dom.js';
import { dayTotals, leftBudget, matches } from '../../js/entries.js';
import { groupOf, spentByGroup } from '../../js/entry-groups.js';
import { amountOf, contextOf, entryRow, kindOf, payeeOf } from '../../js/entry-row.js';
import { shortDate, wholeMoney } from '../../js/format.js';
import { NO_CATEGORY, OTHER, SPLIT, groupIcon } from '../../js/groups.js';
import { icon } from '../../js/icons.js';
import { entriesIn } from '../../js/month-entries.js';
import { monthBar, pickedMonth } from '../../js/month-picker.js';
import { acts, button, lead, note, panel, row } from '../../js/parts.js';
import { categoryPanels, forgetRefusal, wasRefused } from '../../js/pick-category.js';
import { mask, maskName } from '../../js/privacy.js';
import { param, redraw, setParams } from '../../js/router.js';
import { openSplit } from '../../js/split-sheet.js';

const FIRST = 30;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
let shown = FIRST;

// ── The list ───────────────────────────────────────────────
function search(data) {
  const month = pickedMonth(data);
  const context = contextOf(data);
  const { entries, message } = entriesIn(data, month);
  const query = param('q').trim().toLowerCase();
  const only = param('group');
  const matching = entries.filter(t => matches(t, { query, offBudget: context.offBudget }));
  const found = only ? matching.filter(t => groupOf(t, context.index, context.offBudget) === only) : matching;
  return { month, context, entries, matching, found, message, isCut: !!(query || only), only };
}

const clear = () => { setParams({ q: null, group: null }); redraw(); };
const dayOf = (iso) => `${WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]}, ${shortDate(iso)}`;

function dayPanels(data, { found, context, month }) {
  let n = 0;
  // Whole days only, so a day's total is never cut short.
  const days = dayTotals(found, context.offBudget).filter((d) => {
    const keep = n < shown;
    n += d.entries.length;
    return keep;
  });
  return days.map((d) => {
    const head = el('span', 'day');
    head.append(el('span', '', dayOf(d.date)));
    // The total of one entry is that entry's own amount, on the line below.
    if (d.entries.filter(t => leftBudget(t, context.offBudget)).length > 1) head.append(el('span', 'num', wholeMoney(d.spent)));
    return panel(head, d.entries.map(t => entryRow(data, t, { context, month })));
  });
}

function nothingWords(s) {
  if (s.message || s.found.length) return '';
  if (!s.entries.length) return 'No entries yet';
  return s.only === NO_CATEGORY && !param('q') ? 'All have a category' : 'Nothing found';
}

function results(data) {
  const s = search(data);
  const spent = s.found.filter(t => leftBudget(t, s.context.offBudget)).reduce((sum, t) => sum - t.amount, 0);
  const said = el('p', 'found num');
  said.setAttribute('role', 'status');
  said.append(el('span', '', `${mask(`${s.found.length} of ${s.entries.length}`)}, ${wholeMoney(spent)} spent`), button('Clear', { kind: 'plain', onClick: clear, key: 'clear' }));
  const more = s.found.length > shown && button('Show more', { kind: 'plain', key: 'more', onClick: () => { shown += FIRST; redraw(); } });
  const nothing = nothingWords(s);
  return [s.isCut && said, s.message && note(s.message), ...dayPanels(data, s), nothing && note(nothing), more].filter(Boolean);
}

function groupSelect(data) {
  const { matching, context } = search(data);
  const sums = new Map(spentByGroup(matching, context.index, context.offBudget).map(g => [g.name, g.spent]));
  const select = el('select', 'input');
  select.setAttribute('aria-label', 'Group');
  select.dataset.key = 'group';
  const option = (value, text) => {
    const o = el('option', '', text);
    o.value = value;
    return o;
  };
  const names = [...context.index.names, ...(sums.has(OTHER) ? [OTHER] : []), SPLIT, NO_CATEGORY];
  select.append(option('', 'All groups'), ...names.map(name => option(name, `${mask(name)}${sums.has(name) ? `, ${wholeMoney(sums.get(name))}` : ''}`)));
  select.value = param('group');
  select.addEventListener('change', () => { setParams({ group: select.value }); shown = FIRST; select.blur(); redraw(); });
  const box = el('span', 'pick-box');
  box.append(select, icon('go'));
  return box;
}

export function list(data) {
  const field = el('input', 'input');
  Object.assign(field, { type: 'search', placeholder: 'Find an entry', value: param('q'), autocomplete: 'off', enterKeyHint: 'search' });
  field.setAttribute('aria-label', 'Find an entry');
  field.dataset.key = 'search';
  const box = el('div', 'results');
  box.append(...results(data));
  field.addEventListener('input', () => { setParams({ q: field.value }); shown = FIRST; box.replaceChildren(...results(data)); });
  const bar = el('div', 'find-bar');
  bar.setAttribute('role', 'search');
  bar.append(field, groupSelect(data));
  return [el('h1', 'sr', 'Entries'), monthBar(data, { last: data.month }), bar, box];
}

// ── One entry ──────────────────────────────────────────────
let changing = '';   // the entry whose category is being changed

function entry(data, id) {
  const { entries, message } = entriesIn(data, pickedMonth(data));
  const t = entries.find(x => x.id === id);
  if (!t) return [lead({ title: message || 'Entry not found' })];
  const context = contextOf(data);
  const { group, text } = kindOf(t, context);
  const isBare = group === NO_CATEGORY;
  const canFile = !data.app.readOnly && !t.isParent && !context.offBudget.has(t.account) && (!t.isTransfer || !!t.categoryId);
  const isOpen = canFile && (changing === id || isBare || wasRefused(id));
  const start = canFile && !isOpen ? () => { changing = id; redraw(); } : undefined;
  const cancel = () => { changing = ''; forgetRefusal(id); redraw(); };
  return [
    lead({ name: payeeOf(t), figure: amountOf(t), under: shortDate(t.date) }),
    panel('',
      row({ mark: groupIcon(group), name: mask(text), end: start ? 'Change' : '', tone: 'link', onClick: start, key: 'change' }),
      row({ mark: icon('accounts'), name: maskName(t.account), sub: 'Account' })),
    t.isParent && note('Already split. Edit it in Actual.'),
    ...(isOpen ? categoryPanels(t, data, () => { if (changing === id) changing = ''; }) : []),
    acts(canFile && button('Split entry', { onClick: () => openSplit(t, data.categoryOptions), key: 'split' }),
      isOpen && !isBare && button('Cancel', { kind: 'plain', key: 'cancel', onClick: cancel })),
  ];
}

export const rows = { entry };
export const first = (data) => {
  const [top] = search(data).found;
  return top ? ['entry', top.id] : null;
};
