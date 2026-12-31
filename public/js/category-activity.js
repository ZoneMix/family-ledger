// One category's entries and its last 6 months, kept a minute per month so opening a
// line twice asks once. GET api/categories/:id/activity includes the parts of a split,
// which the month's own list leaves out.
import { getJson } from './api.js';

const STALE_MS = 60 * 1000;
const cache = new Map();   // `${month}|${id}` -> { at, data?, error? }
const inFlight = new Map();

// After a change to an entry: what is kept still shows until the new list lands.
export const forgetActivity = () => cache.forEach((entry, key) => cache.set(key, { ...entry, at: 0 }));

async function ask(key, month, id) {
  let entry;
  try {
    entry = { at: Date.now(), data: await getJson(`api/categories/${encodeURIComponent(id)}/activity?month=${encodeURIComponent(month)}`) };
  } catch (err) {
    console.warn('category activity failed:', err.message);
    entry = { at: Date.now(), error: err.message };
  }
  cache.set(key, entry);
  inFlight.delete(key);
  return entry;
}

function request(key, month, id) {
  if (!inFlight.has(key)) inFlight.set(key, ask(key, month, id));
  return inFlight.get(key);
}

// draw(entry) runs at once with what is kept (undefined while there is nothing), and
// again when fresh figures land, as long as box is still on the page.
export function withActivity(box, month, id, draw) {
  const key = `${month}|${id}`;
  const entry = cache.get(key);
  draw(entry);
  if (!entry || Date.now() - entry.at > STALE_MS) request(key, month, id).then((fresh) => { if (box.isConnected) draw(fresh); });
}
