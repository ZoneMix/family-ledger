// An amount that stays covered until it is tapped, even while amounts are shown: the net
// worth is nobody's business on a phone that is passed around. The choice is kept on the
// device.
import { el, onActivate, readStore, writeStore } from './dom.js';
import { coveredMoney } from './format.js';
import { privacyOn } from './privacy.js';

const KEY = 'fl-sensitive-revealed';
const SHOWN = 'reveal-sensitive';

let revealed = readStore(KEY, 'no') === 'yes';

// The label replaces the text for a screen reader, so it carries the amount once that is
// uncovered.
const labelOf = (what, value) => (revealed ? `${what}, ${value}, tap to cover` : `${what}, tap to show`);

function toggle() {
  revealed = !revealed;
  writeStore(KEY, revealed ? 'yes' : 'no');
  applyCover();
  for (const n of document.querySelectorAll('.cover')) {
    n.setAttribute('aria-label', labelOf(n.dataset.what, n.querySelector('.cover-value').textContent));
  }
}

export const applyCover = () => document.body.classList.toggle(SHOWN, revealed);

// Both texts are in the page and the class on the body picks one, so one tap uncovers all
// of them together. "Hide amounts" keeps the length of a figure elsewhere; here that would
// say too much, so a hidden one looks like a covered one.
export function covered(value, what) {
  const text = privacyOn() ? coveredMoney() : value;
  const node = el('span', 'cover');
  node.dataset.what = what;
  node.dataset.key = `cover-${what}`;
  node.setAttribute('role', 'button');
  node.tabIndex = 0;
  node.setAttribute('aria-label', labelOf(what, text));
  node.append(el('span', 'cover-mask', coveredMoney()), el('span', 'cover-value', text));
  onActivate(node, toggle);
  return node;
}
