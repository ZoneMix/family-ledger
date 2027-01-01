// What a phone holds without a network. The real sw.js is run against the files on disk, so
// a file it does not store is one that is missing offline, or one nobody should be served.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { manifestFor, stampedWorker } from '../src/app-files.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
// The worker itself, and the sign-in page: without a network there is no signing in.
const NOT_STORED = ['login.html', 'sw.js'];
const FOLDER = 'https://ledger.test/money/';   // not the root, since the app may stand in a folder

const filesIn = (root) => readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(f => f.isFile()).map(f => relative(root, join(f.parentPath, f.name))).sort();
const pathOf = (key) => new URL(key.url || key, FOLDER).href.slice(FOLDER.length);

// The part of the browser's caches that sw.js uses, over plain Maps.
function cachesOver(held) {
  const cacheOf = (files) => ({
    put: async (key, res) => { files.set(pathOf(key), await res.text()); },
    match: async (key) => (files.has(pathOf(key)) ? new Response(files.get(pathOf(key))) : undefined),
  });
  return {
    keys: async () => [...held.keys()],
    delete: async (name) => held.delete(name),
    open: async (name) => {
      if (!held.has(name)) held.set(name, new Map());
      return cacheOf(held.get(name));
    },
  };
}

// Installs the worker as a browser would: { name, stored, missing, ask, held }. ask() is a
// request of the page, without a network. left: the caches older workers left behind.
async function install(root, left = []) {
  const [missing, on] = [[], {}];
  const held = new Map(left.map(([name, files]) => [name, new Map(Object.entries(files))]));
  let isOffline = false;
  const fetchFile = async (url) => {
    if (isOffline) throw new TypeError('Failed to fetch');
    const path = pathOf(url);
    if (path === 'manifest.json') return Response.json(manifestFor('Test'));
    const file = join(root, path || 'index.html');
    if (existsSync(file)) return new Response(readFileSync(file));
    missing.push(path);
    return new Response('', { status: 404 });
  };
  const self = { location: { href: `${FOLDER}sw.js` }, addEventListener: (type, fn) => { on[type] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  vm.runInNewContext(stampedWorker(root), { URL, Promise, Set, console, fetch: fetchFile, caches: cachesOver(held), self });
  const run = async (type) => {
    let done;
    on[type]({ waitUntil: (p) => { done = p; } });
    await done;
  };
  await run('install');
  const name = [...held.keys()].at(-1);
  const stored = [...held.get(name).keys()].map(path => path || 'index.html').filter(path => path !== 'manifest.json').sort();
  const ask = async (path, mode = 'cors') => {
    isOffline = true;
    let answer = null;
    on.fetch({ request: { url: `${FOLDER}${path}`, method: 'GET', mode }, respondWith: (p) => { answer = p; } });
    return answer && (await answer).text();
  };
  return { name, stored, missing, ask, held, activate: () => run('activate') };
}

const copies = [];
after(() => copies.forEach(root => rmSync(root, { recursive: true })));
function changedCopy(change) {
  const root = mkdtempSync(join(tmpdir(), 'ledger-public-'));
  copies.push(root);
  cpSync(PUBLIC, root, { recursive: true });
  change(root);
  return root;
}
const strayIn = (root, stored) => filesIn(root).filter(f => !stored.includes(f) && !NOT_STORED.includes(f));

describe('the installed app', () => {
  it('holds every file of the page, and public/ has nothing else', async () => {
    const { stored, missing } = await install(PUBLIC);
    assert.deepEqual(missing, [], 'imported or listed, but not on disk');
    assert.deepEqual(strayIn(PUBLIC, stored), [], 'served to anyone who asks, but no screen uses it: delete it, or import it');
  });

  it('would notice a stray file', async () => {
    const root = changedCopy(dir => writeFileSync(join(dir, 'export.csv'), 'Checking 12.00'));
    assert.deepEqual(strayIn(root, (await install(root)).stored), ['export.csv']);
  });

  it('opens without a network, at any month', async () => {
    const { ask } = await install(PUBLIC);
    assert.match(await ask('?month=2026-10', 'navigate'), /<main id="main"/);
    assert.equal(await ask('app.js'), readFileSync(join(PUBLIC, 'app.js'), 'utf8'));
  });

  it('never touches the figures', async () => {
    const { ask } = await install(PUBLIC);
    for (const path of ['api/budget', 'api/transactions/month?month=2026-10', 'login.html']) assert.equal(await ask(path), null, path);
  });
});

describe('a new version', () => {
  it('gets its own name when 1 letter of any file changes, and keeps it when none does', async () => {
    const { name } = await install(PUBLIC);
    assert.match(name, /^ledger-[0-9a-f]{12}$/);
    assert.equal((await install(changedCopy(() => {}))).name, name);
    for (const file of ['icons/icon.svg', 'css/tokens.css', 'screens/goals/goals.js', 'sw.js']) {
      const root = changedCopy(dir => writeFileSync(join(dir, file), readFileSync(join(dir, file), 'utf8').replace(/ /, '\t')));
      assert.notEqual((await install(root)).name, name, file);
    }
  });

  it('sees a file that is renamed', async () => {
    const { name } = await install(PUBLIC);
    const root = changedCopy(dir => renameSync(join(dir, 'icons/icon.svg'), join(dir, 'icons/new.svg')));
    assert.notEqual((await install(root)).name, name);
  });

  it('never opens a file an older version left behind, and clears it away', async () => {
    const { ask, activate, held, name } = await install(PUBLIC, [['family-ledger-v8', { 'app.js': 'old code', 'icons/icon.svg': 'old icon' }]]);
    for (const path of ['app.js', 'icons/icon.svg']) assert.equal(await ask(path), readFileSync(join(PUBLIC, path), 'utf8'), path);
    await activate();
    assert.deepEqual([...held.keys()], [name]);
  });
});

describe('the manifest', () => {
  it('carries the household\'s title and opens in the page color', () => {
    const page = /--page:\s*(#[0-9a-f]{6})/.exec(readFileSync(join(PUBLIC, 'css/tokens.css'), 'utf8'))[1];
    const m = manifestFor('Parker Ledger');
    assert.deepEqual([m.name, m.theme_color, m.background_color], ['Parker Ledger', page, page]);
    for (const { src } of m.icons) assert.ok(existsSync(join(PUBLIC, src)), src);
  });
});
