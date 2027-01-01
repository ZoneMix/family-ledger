// The rules of the page's code (scripts/dev/source-rules.js): the real files break none, and
// each rule is seen to fail on a planted break.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { breaks, readSources } from '../scripts/dev/source-rules.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const TOKENS = ['css/tokens.css', ':root { --page: #e9eef3; }\n@media (prefers-color-scheme: dark) { :root { --page: #090c10; } }'];
const THEMES = '<meta name="theme-color" content="#e9eef3"><meta name="theme-color" content="#090c10">';
const rulesOf = (...files) => breaks(new Map([TOKENS, ...files])).map(b => b.rule);

describe('the page\'s code', () => {
  it('breaks no rule', () => {
    assert.deepEqual(breaks(readSources(PUBLIC)).map(b => `${b.file}: ${b.why}`), []);
  });

  it('links: every name a module imports is one the other exports', async () => {
    const modules = readdirSync(PUBLIC, { recursive: true }).filter(f => f.endsWith('.js') && f !== 'sw.js');
    assert.ok(modules.length > 40);
    for (const file of modules) {
      // Past linking, a module that draws at once stops at the missing document: that is fine here.
      const err = await import(pathToFileURL(join(PUBLIC, file)).href).then(() => null, e => e);
      assert.ok(!err || /document|window|navigator|localStorage|location/.test(err.message), `${file}: ${err?.message}`);
    }
  });
});

describe('each rule', () => {
  it('keeps a place out of another place', () => {
    assert.deepEqual(rulesOf(['screens/home/home.js', "import { a } from '../goals/goals.js';"]), ['place']);
    assert.deepEqual(rulesOf(['js/row.js', "import { a } from '../screens/goals/goals.js';"]), ['place']);
    assert.deepEqual(rulesOf(['screens/home/home.js', "await import('../goals/goals.js');"]), ['place']);
    assert.deepEqual(rulesOf(['screens/home/home.js', "import { a } from './todo.js';\nimport { b } from '../../js/dom.js';"]), []);
  });

  it('keeps colors in the token file', () => {
    assert.deepEqual(rulesOf(['js/a.js', "const c = '#a94700';"]), ['color']);
    for (const c of ['#fff', 'rgb(1 2 3)', 'rgba(1, 2, 3, 0.5)', 'lch(1 2 3)', 'hwb(1 2 3)']) assert.deepEqual(rulesOf(['css/parts.css', `.a { color: ${c}; }`]), ['color'], c);
    assert.deepEqual(rulesOf(['index.html', `${THEMES}<p style="color:#a94700">`]), ['color']);
    assert.deepEqual(rulesOf(['js/a.js', "const to = '#/budget'; const id = '#list'; // see PR #1234"]), []);
  });

  it('keeps the phone\'s own bars in the page color', () => {
    assert.deepEqual(rulesOf(['index.html', THEMES]), []);
    assert.deepEqual(rulesOf(['login.html', THEMES.replace('#090c10', '#000000')]), ['page-color']);
  });

  it('keeps every request where the static demo can answer it', () => {
    assert.deepEqual(rulesOf(['js/a.js', "const r = await fetch('api/budget');"]), ['network']);
    assert.deepEqual(rulesOf(['js/transport.js', 'const r = await fetch(path);']), []);
    assert.deepEqual(rulesOf(['js/a.js', 'prefetch(path); // fetch(path)']), []);
  });

  it('keeps money in the one place that knows the currency and can hide it', () => {
    assert.deepEqual(rulesOf(['screens/goals/goals.js', "v.toLocaleString('en-US', { style: 'currency', currency: 'USD' })"]), ['money']);
    assert.deepEqual(rulesOf(['screens/goals/goals.js', 'const s = `$${v}`;']), ['money']);
    assert.deepEqual(rulesOf(['screens/goals/goals.js', "const s = '$' + v;"]), ['money']);
    assert.deepEqual(rulesOf(['js/format.js', "new Intl.NumberFormat('en-US', { style: 'currency' })"]), []);
  });

  it('keeps out what the design turned down', () => {
    for (const css of ['background: linear-gradient(red, blue)', 'box-shadow: 0 1px 2px', 'text-transform: uppercase', 'filter: drop-shadow(0 0 2px)', 'font-variant: small-caps']) {
      assert.deepEqual(rulesOf(['css/parts.css', `.a { ${css}; }`]), ['look'], css);
    }
    for (const text of ['Paid \u00b7 late', 'Paid \u2014 late']) assert.deepEqual(rulesOf(['js/a.js', `const t = '${text}';`]), ['look'], text);
  });

  it('sees a shared name that is called and never imported', () => {
    const shared = ['js/format.js', 'export const usd = (c) => c;'];
    assert.deepEqual(rulesOf(shared, ['js/a.js', 'export const b = () => say(usd(1));']), ['import']);
    assert.deepEqual(rulesOf(shared, ['js/a.js', "import { usd } from './format.js';\nusd(1);"]), []);
    assert.deepEqual(rulesOf(shared, ['js/a.js', 'function f(usd) { return usd(1); }\nmoney.usd(1);']), []);
  });

  it('keeps the styles under 40 KB', () => {
    assert.deepEqual(rulesOf(['css/parts.css', ' '.repeat(41_000)]), ['weight']);
  });
});
