// Starting the server over either connection: server.js and src/config.js.
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveApi, until } from './rest-api.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ended = [];
afterEach(() => { for (const end of ended.splice(0)) end(); });

function start(env) {
  const stateDir = mkdtempSync(path.join(tmpdir(), 'family-ledger-'));
  const child = spawn(process.execPath, ['--import', './test/stand-ins.js', 'server.js'], {
    cwd: ROOT, env: { PATH: process.env.PATH, STATE_DIR: stateDir, READ_ONLY: 'true', ...env },
  });
  const run = { child, said: '', exited: once(child, 'exit') };
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => { run.said += text; });
  ended.push(() => { child.kill('SIGKILL'); rmSync(stateDir, { recursive: true, force: true }); });
  return run;
}

describe('starting', { timeout: 10000 }, () => {
  it('connects to Actual itself when no REST API is set, and stops cleanly', async () => {
    const run = start({ ACTUAL_PASSWORD: 'made-up', ACTUAL_SYNC_ID: 'made-up' });
    await until(() => /budget ready|fatal/.test(run.said));
    assert.match(run.said, /budget ready/);
    run.child.kill('SIGTERM');
    assert.deepEqual(await run.exited, [0, null]);
  });

  it('reads through the REST API when it is set, and again at each change', async () => {
    const api = await serveApi();
    ended.push(api.close);
    start({ ACTUAL_API_URL: api.url, ACTUAL_API_TOKEN: 'made-up' });
    await until(() => api.state.listeners.length === 1);
    await new Promise(next => setTimeout(next, 200));
    const before = api.names().filter(name => name === 'GET /v2/snapshot').length;
    api.state.listeners[0].write('event: change\ndata: {}\n\n');
    await until(() => api.names().filter(name => name === 'GET /v2/snapshot').length > before);
  });

  const refused = [
    ['an address that is none', { ACTUAL_API_URL: 'localhost:3000' }, /ACTUAL_API_URL must be/],
    ['a sign-in inside the address', { ACTUAL_API_URL: 'http://me:hidden@localhost:3000' }, /ACTUAL_API_URL must be/],
    ['a token of 2 lines', { ACTUAL_API_TOKEN: 'hidden\nhidden' }, /ACTUAL_API_TOKEN must be/],
  ];
  for (const [what, env, reason] of refused) {
    it(`refuses ${what}, and does not repeat it`, async () => {
      const run = start({ ACTUAL_API_URL: 'http://127.0.0.1:1', ACTUAL_API_TOKEN: 'made-up', ...env });
      assert.deepEqual(await run.exited, [1, null]);
      assert.match(run.said, reason);
      assert.doesNotMatch(run.said, /hidden/);
    });
  }
});
