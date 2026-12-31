// Net worth: the figure, then what is owned and what is owed. These are the most private
// amounts in the app, so each stays covered until tapped, and a covered one always looks
// the same: no sign, no percent and no length to guess from.
import { covered } from '../../js/cover.js';
import { el } from '../../js/dom.js';
import { longDate, percent, wholeUnits, ymShort } from '../../js/format.js';
import { icon } from '../../js/icons.js';
import { block, lead, panel, row } from '../../js/parts.js';
import { monthWords, netWorthChart } from './networth-chart.js';
import { balance, change, everyMonth, summarize } from './networth-model.js';

const TAP = 'Tap to show or hide';
const nothing = () => [lead({ title: 'No figures yet' })];

const line = (name, value, mark, sub) => value !== 0 && row({ mark: icon(mark), name, sub, end: covered(wholeUnits(value), name) });

export function list({ networth: nw }) {
  if (!nw) return nothing();
  const b = balance(nw.components);
  const valued = nw.manualAsof && `Valued ${longDate(nw.manualAsof)}`;
  return [
    lead({ name: 'Net worth', figure: covered(wholeUnits(nw.total), 'Net worth'), under: TAP }),
    panel('Owned', line('Home', b.home, 'g-home', valued), line('Cars', b.cars, 'g-transport', valued), line('Held off budget', b.held, 'g-investing'), line('Cash', b.cash, 'accounts')),
    panel('Owed', line('Loans', b.loans, 'g-savings'), line('Cards beyond cash', b.cards, 'g-savings')),
    summarize(nw.series) && panel('', row({ mark: icon('networth'), name: 'Over time', to: 'networth/time/all' })),
  ];
}

// ── Over time ──────────────────────────────────────────────
const sign = (v) => (v > 0 ? '+' : '');
const moved = ({ diff, share }) => `${sign(diff)}${wholeUnits(diff)}${share === null ? '' : `, ${sign(share)}${percent(share)}`}`;

function since({ prev, yearAgo, peak, latest }, total) {
  const from = (p) => p && row({ name: `Since ${ymShort(p.ym)}`, end: covered(moved(change(p, total)), `Since ${ymShort(p.ym)}`) });
  return panel('Change', from(prev), yearAgo !== prev && from(yearAgo), peak !== latest && row({ name: `Highest, ${ymShort(peak.ym)}`, end: covered(wholeUnits(peak.total), 'Highest') }));
}

function time({ networth: nw }, _, { wide }) {
  const s = summarize(nw?.series);
  if (!s) return nothing();
  const months = everyMonth(s.points);
  const { owned, owed } = balance(nw.components);
  const head = el('div');
  // The figure of the month that is picked in the drawing.
  const show = (i) => {
    const m = i === null ? null : months[i];
    head.replaceChildren(lead({ name: 'Net worth', figure: covered(wholeUnits(m ? m.total : nw.total), 'Net worth'), under: m ? monthWords(m) : TAP }));
  };
  show(null);
  return [
    head, wide && months.length > 1 && block('', netWorthChart(months, show)), since(s, nw.total),
    panel('', row({ name: 'Owned', end: covered(wholeUnits(owned), 'Owned') }), row({ name: 'Owed', end: covered(wholeUnits(owed), 'Owed') }), row({ name: 'On budget', end: covered(wholeUnits(nw.liquid), 'On budget') })),
  ];
}

export const rows = { time };
export const first = ({ networth: nw }) => (summarize(nw?.series) ? ['time', 'all'] : null);
