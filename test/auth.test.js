// The optional password (src/auth.js), and that the sign-in page can stand without one.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SESSION_COOKIE_NAME, createAuthGate, createLoginLimiter, sessionToken } from '../src/auth.js';

const PUBLIC = new URL('../public/', import.meta.url);
const PASSWORD = 'an invented test phrase';

// What the gate does with a request: 'next', a status, or the address it sends it to.
function ask(gate, path, cookie) {
  let done = null;
  const res = { status: (code) => ({ json: () => { done = code; } }), redirect: (_, to) => { done = to; } };
  gate({ path, headers: { cookie } }, res, () => { done = 'next'; });
  return done;
}

describe('the gate', () => {
  const gate = createAuthGate({ dashboardPassword: PASSWORD });

  it('is open without a password', () => {
    assert.equal(ask(createAuthGate({ dashboardPassword: null }), '/api/budget'), 'next');
  });

  it('keeps figures and code from whoever has not signed in', () => {
    assert.equal(ask(gate, '/api/budget'), 401);
    for (const path of ['/', '/app.js', '/css/charts.css', '/sw.js']) assert.equal(ask(gate, path), '/login.html', path);
  });

  it('lets in the cookie of this password and no other', () => {
    assert.equal(ask(gate, '/api/budget', `a=b; ${SESSION_COOKIE_NAME}=${sessionToken(PASSWORD)}`), 'next');
    assert.equal(ask(gate, '/api/budget', `${SESSION_COOKIE_NAME}=${sessionToken('an older phrase')}`), 401);
  });

  it('lets through every file the sign-in page needs', () => {
    const html = readFileSync(new URL('login.html', PUBLIC), 'utf8');
    const needed = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
    assert.ok(needed.length >= 4);
    for (const path of ['login.html', ...needed]) {
      assert.ok(existsSync(new URL(path, PUBLIC)), path);
      assert.equal(ask(gate, `/${path}`), 'next', path);
    }
  });
});

describe('the sign-in', () => {
  it('stops an address after 5 tries in a minute, and only that one', () => {
    const isLimited = createLoginLimiter();
    assert.deepEqual(Array.from({ length: 6 }, () => isLimited('a')), [false, false, false, false, false, true]);
    assert.equal(isLimited('b'), false);
  });
});
