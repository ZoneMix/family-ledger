// scripts/dev/source-rules.js: the rules of the page's code that a machine can decide.
// test/source-rules.test.js runs them over public/ and plants a break of each. The reasons
// are in docs/agents/design.md. A rule: (file, text, all files) => why it is broken.

import { readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';

const TOKENS = 'css/tokens.css';
const CSS_MAX = 40_000;
const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab)\(/i;
const LOOKS = /gradient\(|(?:box|text|drop)-shadow|(?:box|text)Shadow|small-caps|text-?transform:\s*['"]?uppercase|[\u00b7\u2014]|&m(?:iddot|dash);/i;
const IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*['"](\.[^'"]+)['"]/g;
const MONEY = /style:\s*['"]currency['"]|\$\$\{|['"`][$€£¥][ '"`]\s*\+/;
const THEME = /<meta name="theme-color"[^>]*>/g;
const MONEY_FILE = 'js/format.js';
const ASKS = new Set(['js/transport.js', 'sw.js', 'login.html']);

// Names are looked for in code alone: a comment may say what it likes.
const codeOf = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const placeOf = (file) => /^screens\/([^/]+)\//.exec(file)?.[1];

function wrongPlace(file, text) {
  if (!file.endsWith('.js')) return null;
  const other = [...text.matchAll(IMPORT)].map(m => posix.join(posix.dirname(file), m[1]))
    .find(to => placeOf(to) && placeOf(to) !== placeOf(file));
  return other && `imports ${other}, which belongs to another place. Move what both need to js/`;
}

function strayColor(file, text) {
  if (!/\.(js|css|html)$/.test(file) || file === TOKENS) return null;
  const [found] = COLOR.exec(codeOf(text).replace(THEME, '')) || [];
  return found && `names the color ${found}. Give it a token in ${TOKENS}, so both themes and the contrast test know it`;
}

// A name another module exports, called here with nothing that brings it in: it links, it
// passes every test that never gets that far, and it stops the screen when it runs.
function notImported(file, text, files) {
  if (!file.endsWith('.js')) return null;
  const code = codeOf(text);
  const shared = [...files].filter(([name]) => name.startsWith('js/') && name !== file)
    .flatMap(([, other]) => [...other.matchAll(/export (?:async )?(?:const|function) (\w+)/g)].map(m => m[1]));
  const calls = new Set([...code.matchAll(/(?<![.\w$])(\w+)\(/g)].map(m => m[1]));
  const known = new Set([...code.matchAll(/(?:const|let|function)\s+(\w+)|[{(,]\s*(\w+)\s*(?=[,)}=:])/g)].map(m => m[1] || m[2]));
  const missing = shared.find(name => calls.has(name) && !known.has(name));
  return missing && `calls ${missing}() without importing it`;
}

function wrongPageColor(file, text, files) {
  if (!file.endsWith('.html')) return null;
  const page = [...files.get(TOKENS).matchAll(/--page:\s*(#[0-9a-f]{6})/gi)].map(m => m[1]);
  const found = [...text.matchAll(/name="theme-color"[^>]*content="([^"]+)"/g)].map(m => m[1]);
  return found.join() !== page.join() && `theme-color is ${found.join(' and ')}, but --page is ${page.join(' and ')}`;
}

const RULES = {
  place: wrongPlace,
  color: strayColor,
  import: notImported,
  'page-color': wrongPageColor,
  network: (file, text) => /\.(js|html)$/.test(file) && !ASKS.has(file) && /(?<![.\w$])fetch\(/.test(codeOf(text))
    && 'asks the server itself, which the static demo does not have. Use js/api.js',
  money: (file, text) => file.endsWith('.js') && file !== MONEY_FILE && MONEY.test(codeOf(text))
    && `writes money itself, so it would miss the currency and "Hide amounts". Use ${MONEY_FILE}`,
  look: (file, text) => LOOKS.test(text) && `has "${LOOKS.exec(text)[0]}", which the design turned down`,
  weight: (file, _, files) => file === TOKENS
    && [...files].filter(([name]) => name.endsWith('.css')).reduce((sum, [, css]) => sum + css.length, 0) > CSS_MAX
    && `the styles are over ${CSS_MAX / 1000} KB together`,
};

// { 'js/dom.js': text } for every text file under a folder.
export const readSources = (root) => new Map(readdirSync(root, { recursive: true })
  .filter(f => /\.(js|css|html|json)$/.test(f)).map(f => [f, readFileSync(join(root, f), 'utf8')]));

// [{ rule, file, why }] for each file that breaks a rule.
export const breaks = (files) => [...files].flatMap(([file, text]) => Object.entries(RULES)
  .map(([rule, check]) => ({ rule, file, why: check(file, text, files) })).filter(b => b.why));
