// Where the page is: #/place/kind/id. A place is a list (Budget), a kind and id is one row
// of it, opened (#/budget/group/abc). A phone shows one at a time, a laptop both. What is
// picked besides that is the query (?month=, ?q=, ?group=), so a reload, the back button
// and a link all land on the same screen.
//
// A place is screens/<name>/<name>.js and exports:
//   list(data, ctx)          the nodes of its list
//   rows                     { kind: (data, id, ctx) => nodes } for what a row opens
//   first(data, ctx)         [kind, id] a laptop opens beside the list, or null
//   up(data, kind, id)       optional: [kind, id] a row's screen stands under, or null
// ctx is { wide }.
import { getData } from './live.js';

// has(data) leaves a place out of the menu while the server has nothing for it.
export const PLACES = [
  { name: 'home', label: 'Home', mark: 'home' },
  { name: 'budget', label: 'Budget', mark: 'budget' },
  { name: 'entries', label: 'Entries', mark: 'entries' },
  { name: 'accounts', label: 'Accounts', mark: 'accounts' },
  { name: 'goals', label: 'Goals', mark: 'goals', has: (data) => !!data?.goals?.some(g => g.funded !== null && g.target) },
  { name: 'networth', label: 'Net worth', mark: 'networth', has: (data) => !!data?.networth },
];
export const MORE = 'rest';   // a phone's list of the places its bar has no room for
const names = new Set([...PLACES.map(p => p.name), MORE]);

function decoded(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return '';   // a cut-off link
  }
}

// { place, kind, id } from a hash and a query.
export function parseAddress(hash, search = '') {
  const [place, kind = '', id = ''] = hash.replace(/^#\/?/, '').split('?')[0].split('/').map(decoded);
  if (names.has(place)) return { place, kind, id };
  // A bookmark from version 1 names only a month, which was a month of the budget.
  const isMonth = !place && new URLSearchParams(search).has('month');
  return { place: isMonth ? 'budget' : 'home', kind: '', id: '' };
}

export const at = () => parseAddress(window.location.hash, window.location.search);
export const param = (key) => new URLSearchParams(window.location.search).get(key) || '';

// 'budget/group/abc', what row({ to }) takes. A query may follow it: 'budget?month=2026-11'.
export const address = (...parts) => parts.filter(Boolean).map(encodeURIComponent).join('/');

const urlWith = (params, hash) => `${window.location.pathname}${String(params) ? `?${params}` : ''}${hash}`;

// Changes what is picked on this screen, and leaves the rest of the address alone. It
// replaces the entry in the history: back leaves the screen, not the last filter.
export function setParams(changes) {
  const params = new URLSearchParams(window.location.search);
  for (const [k, v] of Object.entries(changes)) {
    if (v === null || v === '') params.delete(k); else params.set(k, v);
  }
  window.history.replaceState(window.history.state, '', urlWith(params, window.location.hash));
}

let onMove = () => {};
let paint = () => {};
let steps = 0;                  // moves made inside the app, so Back never leaves it
let last = '';
const scrolls = new Map();      // address -> how far down a phone was
const here = () => `${window.location.search}${window.location.hash}`;

// Moves within a place keep what is picked there, unless the address names its own query.
export function go(to) {
  const [path, query] = to.split('?');
  const stays = parseAddress(`#/${path}`).place === at().place;
  scrolls.set(last, window.scrollY);
  steps += 1;
  window.history.pushState({ steps }, '', urlWith(new URLSearchParams(query ?? (stays ? window.location.search : '')), `#/${path}`));
  last = here();
  onMove({ y: 0, isBack: false });
}

export const goBack = (otherwise) => (steps > 0 ? window.history.back() : go(otherwise));

// Every link inside the app goes through go(). With a modifier key it stays the browser's.
function onClick(e) {
  const a = e.target.closest?.('a[href^="#/"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go(a.getAttribute('href').slice(2));
}

// A link opened in a new tab has its query behind the hash: put it where param() looks. A
// bookmarked month gets its place, which it would lose with the month.
function tidyAddress() {
  const [hash, query] = window.location.hash.split('?');
  const params = new URLSearchParams(query ?? window.location.search);
  const isMonthOnly = !hash && params.has('month');
  if (query !== undefined || isMonthOnly) window.history.replaceState(window.history.state, '', urlWith(params, isMonthOnly ? '#/budget' : hash));
}

export const redraw = () => (getData() ? paint() : undefined);

// draw() is every drawing, move({ y, isBack, isStill }) runs once after the address changed.
export function startRouter({ draw, move }) {
  paint = draw;
  onMove = move;
  tidyAddress();
  last = here();
  steps = window.history.state?.steps || 0;
  window.history.scrollRestoration = 'manual';
  document.addEventListener('click', onClick);
  window.addEventListener('popstate', (e) => {
    scrolls.set(last, window.scrollY);
    tidyAddress();
    const isBack = (e.state?.steps || 0) < steps;
    steps = e.state?.steps || 0;
    last = here();
    // A swipe from the edge has already moved the screens itself.
    onMove({ y: scrolls.get(last) || 0, isBack, isStill: !!e.hasUAVisualTransition });
  });
}
