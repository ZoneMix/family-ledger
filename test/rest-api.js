// A small server that answers as actual-budget-rest-api 3 does.
import { once } from 'node:events';
import { createServer } from 'node:http';

export const SNAPSHOT = {
  month: '2026-10', months: ['2026-09', '2026-10'], budget: { month: '2026-10', toBudget: 40000 },
  accounts: [{ id: 'a1', name: 'Checking', balance: 12300 }],
  transactions: [{ id: 't1', date: '2026-10-04' }], recent: [{ id: 't1' }, { id: 't0' }],
};

// answers: { 'GET /v2/budgets/2026-09': (json, body, res) => … }, next to the snapshot.
export async function serveApi(answers = {}) {
  const asked = [];
  const state = { etag: '"1"', current: 'true', listeners: [] };
  const server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    const body = text && JSON.parse(text);
    const json = (status, value) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
    const name = `${req.method} ${req.url}`;
    const isKnown = name === 'GET /v2/snapshot' && req.headers['if-none-match'] === state.etag;
    asked.push({ name, body, isKnown, auth: req.headers.authorization });
    if (answers[name]) return answers[name](json, body, res);
    if (name === 'GET /v2/snapshot/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' }).write('event: change\ndata: {}\n\n');
      return state.listeners.push(res);
    }
    if (name !== 'GET /v2/snapshot') return json(404, { error: 'not found' });
    res.setHeader('ETag', state.etag).setHeader('X-Snapshot-Current', state.current);
    return isKnown ? res.writeHead(304).end() : json(200, SNAPSHOT);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    asked,
    state,
    names: () => asked.map(a => a.name),
    close() { server.closeAllConnections(); server.close(); },
  };
}

export const until = async (test) => { while (!test()) await new Promise(next => setTimeout(next, 2)); };
