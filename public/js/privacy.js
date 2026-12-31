// "Hide amounts": every digit becomes a #, and payee and account names too. It is kept on
// the device. Net worth has a cover of its own besides (js/cover.js).
import { readStore, writeStore } from './dom.js';

const KEY = 'fl-privacy';

let hidden = readStore(KEY, 'off') === 'on';
const listeners = new Set();

export const privacyOn = () => hidden;
export const mask = (text) => (hidden ? String(text).replace(/\p{Nd}/gu, '#') : String(text));
// Names keep their shape (spaces stay), so whoever knows the list can still find a row.
export const maskName = (text) => (hidden ? String(text).replace(/\S/gu, '#') : String(text));

// Called after "hide amounts" flips, so the page can redraw.
export const onPrivacyChange = (fn) => listeners.add(fn);

export function togglePrivacy() {
  hidden = !hidden;
  writeStore(KEY, hidden ? 'on' : 'off');
  for (const fn of listeners) fn(hidden);
}
