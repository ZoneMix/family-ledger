// Things to do that were put off on purpose, kept on the device. Each comes back by itself:
// the next day, or as soon as it is about something else than it was.
import { readStore, writeStore } from '../../js/dom.js';

const KEY = 'fl-set-aside';

function read() {
  try {
    return JSON.parse(readStore(KEY, '{}')) || {};
  } catch {
    return {};   // a damaged note only means nothing is set aside
  }
}

// today: 'YYYY-MM-DD', the server's day.
const isAside = (decision, note, today) => !!note && note.sig === decision.sig && (decision.until === 'change' || note.on === today);

// { open, aside } of a list of decisions.
export function sortAside(list, today, notes = read()) {
  const aside = list.filter(d => isAside(d, notes[d.id], today));
  return { open: list.filter(d => !aside.includes(d)), aside };
}

export const setAside = (d, today) => writeStore(KEY, JSON.stringify({ ...read(), [d.id]: { sig: d.sig, on: today } }));
export function bringBack(d) {
  const { [d.id]: _, ...rest } = read();
  writeStore(KEY, JSON.stringify(rest));
}
