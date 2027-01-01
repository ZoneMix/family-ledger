// The connection through the REST API, against a small server that answers as it does:
// src/actual-rest.js.
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect } from '../src/actual-rest.js';

const SNAPSHOT = {
  month: '2026-10', months: ['2026-09', '2026-10'], budget: { month: '2026-10', toBudget: 40000 },
  accounts: [{ id: 'a1', name: 'Checking', balance: 12300 }],
  transactions: [{ id: 't1', date: '2026-10-04' }], recent: [{ id: 't1' }, { id: 't0' }],
};
const open = [];
afterEach(async () => { for (const close of open.splice(0)) await close(); });

// answers: { 'GET /v2/budgets/2026-09': (req, res, body) => … }, next to the snapshot.
async function api(answers = {}) {
  const asked = [];
  const state = { etag: '"1"', isCurrent: true, listeners: [] };
  const server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    const body = text && JSON.parse(text);
    const json = (status, value) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
    const name = `${req.method} ${req.url}`;
    const isKnown = name === 'GET /v2/snapshot' && req.headers['if-none-match'] === state.etag;
    asked.push({ name, body, isKnown, auth: req.headers.authorization });
    if (answers[name]) return answers[name](json, body);
    if (name === 'GET /v2/snapshot/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' }).write('event: change\ndata: {}\n\n');
      return state.listeners.push(res);
    }
    if (name !== 'GET /v2/snapshot') return json(404, { error: 'not found' });
    res.setHeader('ETag', state.etag).setHeader('X-Snapshot-Current', String(state.isCurrent));
    return isKnown ? res.writeHead(304).end() : json(200, SNAPSHOT);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  open.push(() => { server.closeAllConnections(); server.close(); });
  const connection = await connect({ actualApiUrl: `http://127.0.0.1:${server.address().port}`, actualApiToken: 'made-up' }, { againMs: 5 });
  open.unshift(connection.close);
  return { ...connection, asked, state, names: () => asked.map(a => a.name) };
}
const until = async (test) => { while (!test()) await new Promise(next => setTimeout(next, 2)); };

describe('reading through the REST API', () => {
  it('draws this month from 1 answer, sent once', async () => {
    const { actual, asked, names } = await api();
    assert.deepEqual(await actual.month('2026-10'), SNAPSHOT.budget);
    assert.deepEqual(await actual.accounts(), SNAPSHOT.accounts);
    assert.deepEqual(await actual.entriesBetween('2026-10-01', '2026-10-31'), SNAPSHOT.transactions);
    assert.deepEqual(await actual.recentEntries(1), [{ id: 't1' }]);
    assert.deepEqual(new Set(names()), new Set(['GET /v2/snapshot']));
    assert.deepEqual(asked.map(a => a.isKnown), [false, true, true, true, true]);
    assert.ok(asked.every(a => a.auth === 'Bearer made-up'));
  });

  it('asks for what the snapshot does not hold', async () => {
    const { actual, asked } = await api({
      'GET /v2/budgets/2026-09': (json) => json(200, { success: true, budget: { month: '2026-09' } }),
      'POST /v2/query': (json) => json(200, { success: true, data: [{ id: 't9' }], truncated: false }),
    });
    assert.deepEqual(await actual.month('2026-09'), { month: '2026-09' });
    assert.deepEqual(await actual.entriesBetween('2026-09-01', '2026-09-30'), [{ id: 't9' }]);
    assert.deepEqual(asked.at(-1).body.query.filter, { date: [{ $gte: '2026-09-01' }, { $lte: '2026-09-30' }] });
  });

  it('fails rather than add up an answer that was cut short', async () => {
    const { actual } = await api({ 'POST /v2/query': (json) => json(200, { data: [{ id: 't9' }], truncated: true }) });
    await assert.rejects(actual.entriesInCategory('food', '2026-05-01', '2026-10-31'), /cut the answer short/);
  });

  it('does not take figures from before an outage for new ones', async () => {
    const { actual, state } = await api();
    await actual.sync();
    state.isCurrent = false;
    await assert.rejects(actual.sync(), /cannot reach the Actual server/);
  });
});

describe('changing through the REST API', () => {
  it('sends a category, the parts of a split without empty notes, and a bank sync', async () => {
    const done = (json) => json(200, { success: true });
    const { actual, asked } = await api({ 'PUT /v2/transactions/t1': done, 'POST /v2/accounts/a1/bank-sync': done });
    await actual.setCategory('t1', null);
    assert.deepEqual(asked.at(-1).body, { fields: { category: null } });
    await actual.split('t1', [{ amount: -600, category: 'food', notes: 'bread' }, { amount: -400, category: null, notes: null }]);
    assert.deepEqual(asked.at(-1).body, { fields: { subtransactions: [{ amount: -600, category: 'food', notes: 'bread' }, { amount: -400, category: null }] } });
    await actual.syncBank('a1');
    assert.equal(asked.at(-1).name, 'POST /v2/accounts/a1/bank-sync');
  });

  it('says which setting is wrong, and what else the API answered', async () => {
    const answered = (status) => api({ 'PUT /v2/transactions/t1': (json) => json(status, { error: 'busy' }) });
    await assert.rejects((await answered(403)).actual.setCategory('t1', null), /ACTUAL_API_TOKEN only reads/);
    await assert.rejects((await answered(503)).actual.setCategory('t1', null), /answered 503: busy/);
    await assert.rejects(api({ 'GET /v2/snapshot': (json) => json(401, {}) }), /refused ACTUAL_API_TOKEN/);
    await assert.rejects(connect({ actualApiUrl: 'http://127.0.0.1:1', actualApiToken: 'made-up' }), /REST API did not answer/);
  });
});

describe('waiting for changes', { timeout: 5000 }, () => {
  it('reports each one, and a gap in listening as one', async () => {
    const { onChange, state } = await api();
    let changes = 0;
    onChange(() => { changes += 1; });
    await until(() => changes === 1);
    state.listeners[0].write('event: ch');
    state.listeners[0].write('ange\ndata: {}\n\n: still here\n\n');
    await until(() => changes === 2);
    state.listeners[0].end();
    await until(() => changes === 3);
    assert.equal(state.listeners.length, 2);
  });
});
