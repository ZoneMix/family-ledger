// The bar of a phone, with the list behind its last button, and the menu of a laptop.
import { $, el, keepingFocus } from './dom.js';
import { icon } from './icons.js';
import { getData } from './live.js';
import { lead, panel, row } from './parts.js';
import { privacyOn, togglePrivacy } from './privacy.js';
import { MORE, PLACES } from './router.js';
import { bankTrouble } from './sync-state.js';

const IN_BAR = 3;
const BAR = PLACES.slice(0, IN_BAR);
const TROUBLE = 'Banks need a look';

export const isInBar = (name) => name === MORE || BAR.some(p => p.name === name);
const shownOf = (places) => places.filter(p => !p.has || p.has(getData()));

export const titleOf = (data) => data?.app.title || 'Ledger';
export const sampleLabel = () => getData()?.app.demo && el('p', 'sample', 'Sample data');

// Accounts says in the menu itself when a bank has stopped updating, and so does More,
// which has Accounts in it on a phone.
function markOf({ name, mark }) {
  const isWarned = (name === 'accounts' || name === MORE) && bankTrouble(getData()?.bankSync);
  if (!isWarned) return [icon(mark)];
  const spoken = el('span', 'sr', TROUBLE);
  if (name === 'accounts') return [icon('bank-off', 'warn'), spoken];
  const dotted = el('span', 'nav-late');
  dotted.append(icon(mark));
  return [dotted, spoken];
}

function link(place, isHere, cls = 'nav-i') {
  const a = el('a', cls);
  // The empty query clears what is picked: tapping the place again starts it over.
  a.href = `#/${place.name}?`;
  a.dataset.key = `nav-${place.name}`;
  const [mark, spoken] = markOf(place);
  a.append(mark, el('span', '', place.label), ...(spoken ? [spoken] : []));
  if (isHere) a.setAttribute('aria-current', 'page');
  return a;
}

function hideButton() {
  const b = el('button', 'nav-i');
  b.type = 'button';
  b.dataset.key = 'hide';
  b.setAttribute('aria-pressed', privacyOn() ? 'true' : 'false');
  b.append(icon(privacyOn() ? 'eye-off' : 'eye'), el('span', '', 'Hide amounts'));
  b.addEventListener('click', togglePrivacy);
  return b;
}

function menuItems(place) {
  const foot = el('div', 'nav-foot');
  foot.append(...[sampleLabel(), hideButton()].filter(Boolean));
  const rest = shownOf(PLACES.slice(IN_BAR));
  return [
    el('p', 'nav-name', getData() ? titleOf(getData()) : ''),
    ...BAR.map(p => link(p, p.name === place)),
    ...rest.map((p, i) => link(p, p.name === place, i ? 'nav-i' : 'nav-i nav-rest')),
    foot,
  ];
}

const barItems = (place) => [
  ...BAR.map(p => link(p, p.name === place)),
  link({ name: MORE, label: 'More', mark: 'g-other' }, !BAR.some(p => p.name === place)),
];

export function drawMenu(place, isWide) {
  const nav = $('#nav');
  const items = isWide ? menuItems(place) : barItems(place);
  keepingFocus(nav, () => nav.replaceChildren(...items));
}

export function moreList() {
  const hides = privacyOn();
  return [
    sampleLabel(), lead({ title: titleOf(getData()) }),
    panel('', shownOf(PLACES.slice(IN_BAR)).map(p => row({
      mark: markOf(p)[0], name: p.label, sub: p.name === 'accounts' && bankTrouble(getData().bankSync) ? TROUBLE : '', to: p.name,
    }))),
    panel('', row({ mark: icon(hides ? 'eye-off' : 'eye'), name: hides ? 'Show amounts' : 'Hide amounts', onClick: togglePrivacy, key: 'hide' })),
  ];
}
