// src/actual-rest.js: Actual through actual-budget-rest-api 3 or newer, in place of a copy
// of the budget in this process. `actual` has the same methods as in actual.js.
//
// /v2/snapshot answers the current month, every balance and the newest entries at once, and
// says 304 until something changes. What it does not hold is asked for on its own.

import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { firstDay, lastDay } from './calendar.js';
import * as queries from './queries.js';

const ANSWER_MS = 30000;
// Banks are slow. bank-sync.js gives up on an account before this does.
const BANK_MS = 120000;
const LISTEN_AGAIN_MS = 5000;

const WHY = {
  401: 'the REST API refused ACTUAL_API_TOKEN',
  403: 'ACTUAL_API_TOKEN only reads, and this needs a token that can write',
  404: 'the REST API does not have this, or is older than version 3',
};

// config: { actualApiUrl, actualApiToken }
function client({ actualApiUrl, actualApiToken }) {
  return async function ask(method, path, { body, headers, signal = AbortSignal.timeout(ANSWER_MS) } = {}) {
    const res = await fetch(`${actualApiUrl}/v2/${path}`, {
      method,
      signal,
      // Followed, a proxy's sign-in page would count as a saved change.
      redirect: 'error',
      headers: { Authorization: `Bearer ${actualApiToken}`, ...(body && { 'Content-Type': 'application/json' }), ...headers },
      body: body && JSON.stringify(body),
    }).catch((err) => { throw new Error(`the REST API did not answer: ${err.cause?.code ?? err.cause?.message ?? err.message}`); });
    if (res.ok || res.status === 304) return res;
    const said = await res.json().then(answer => answer.error, () => '');
    throw new Error(WHY[res.status] ?? `the REST API answered ${res.status}${said ? `: ${said}` : ''}`);
  };
}

// The snapshot last received, asked for again each time but sent only when it changed.
function snapshots(ask) {
  let held = null;
  return async function snapshot() {
    const res = await ask('GET', 'snapshot', { headers: held ? { 'If-None-Match': held.etag } : {} });
    if (res.status !== 304) held = { etag: res.headers.get('etag'), data: await res.json() };
    return { ...held.data, isCurrent: res.headers.get('x-snapshot-current') !== 'false' };
  };
}

function methods(ask) {
  const snapshot = snapshots(ask);
  const rowsOf = async (query) => {
    const { data, truncated } = await (await ask('POST', 'query', { body: { query } })).json();
    if (truncated) throw new Error('the REST API cut the answer short: raise ACTUAL_QUERY_MAX_RESULTS there');
    return data;
  };
  const change = (id, fields) => ask('PUT', `transactions/${id}`, { body: { fields } });

  return {
    // The API keeps in step by itself. Without this, figures from before an outage would
    // count as new ones.
    async sync() {
      if (!(await snapshot()).isCurrent) throw new Error('the REST API cannot reach the Actual server');
    },
    months: async () => (await snapshot()).months,
    async month(month) {
      const now = await snapshot();
      if (month === now.month) return now.budget;
      return (await (await ask('GET', `budgets/${month}`)).json()).budget;
    },
    accounts: async () => (await snapshot()).accounts,
    async recentEntries(limit) {
      return (await snapshot()).recent.slice(0, limit);
    },
    async entriesBetween(start, end) {
      const now = await snapshot();
      const isThisMonth = start === firstDay(now.month) && end === lastDay(now.month);
      return isThisMonth ? now.transactions : rowsOf(queries.entriesBetween(start, end));
    },
    entriesInCategory: (category, start, end) => rowsOf(queries.entriesInCategory(category, start, end)),
    entry: async (id) => (await rowsOf(queries.entryById(id)))[0] ?? null,

    setCategory: (id, category) => change(id, { category }),
    // The API takes a part without a note, and no note that is null.
    split: (id, parts) => change(id, { subtransactions: parts.map(({ notes, ...part }) => (notes ? { ...part, notes } : part)) }),
    syncBank: (accountId) => ask('POST', `accounts/${accountId}/bank-sync`, { signal: AbortSignal.timeout(BANK_MS) }),
  };
}

// Calls changed() for each change the API reports. It reports one at every start, for what was
// missed while nobody listened. Returns a function that stops it.
function listen(ask, changed, log, againMs) {
  const stopped = new AbortController();
  let timer;
  async function open() {
    try {
      const res = await ask('GET', 'snapshot/events', { signal: stopped.signal });
      for await (const line of createInterface({ input: Readable.fromWeb(res.body) })) {
        if (line === 'event: change') changed();
      }
    } catch (err) {
      if (!stopped.signal.aborted) log('waiting for changes failed (non-fatal):', err.message);
    }
    if (!stopped.signal.aborted) timer = setTimeout(open, againMs);
  }
  open();
  return () => {
    clearTimeout(timer);
    stopped.abort();
  };
}

// Throws when the API cannot be reached or refuses the token.
export async function connect(config, { log = () => {}, againMs = LISTEN_AGAIN_MS } = {}) {
  const ask = client(config);
  const actual = methods(ask);
  await actual.months();
  const stops = [];
  return {
    actual,
    onChange: (changed) => { stops.push(listen(ask, changed, log, againMs)); },
    close: async () => stops.forEach(stop => stop()),
  };
}
