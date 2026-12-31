// Dead-CSS audit: every class a stylesheet in public/css/ styles is written somewhere in
// the page's HTML or JavaScript, and every custom property is read somewhere. Exits 1 if
// not, so styles nobody uses cannot pile up. Run: node scripts/dev/css-audit.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PUBLIC = join(ROOT, 'public');

const textOf = (test) => readdirSync(PUBLIC, { recursive: true }).filter(f => test.test(f))
  .map(f => readFileSync(join(PUBLIC, f), 'utf8')).join('\n');
const css = textOf(/\.css$/).replace(/\/\*[\s\S]*?\*\//g, '');
const code = textOf(/\.(js|html)$/);

const namesIn = (text, pattern) => [...new Set([...text.matchAll(pattern)].map(m => m[1]))].sort();
const isIn = (text, name) => new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(text);

// Only what stands before a brace is a selector.
const selectors = css.replace(/[^{};]*[;}]/g, '');
const classes = namesIn(selectors, /\.(-?[_a-zA-Z][\w-]*)/g);
const unusedClasses = classes.filter(name => !isIn(code, name));

// js/groups.js puts the last part of a group's color together itself: --g-food.
const properties = namesIn(css, /(--[\w-]+)\s*:/g).filter(name => !name.startsWith('--g-'));
const unusedProperties = properties.filter(name => !css.includes(`var(${name}`) && !code.includes(`var(${name}`));

const unused = [...unusedClasses.map(c => `.${c}`), ...unusedProperties];
console.log(`css classes: ${classes.length}, custom properties: ${properties.length}, unused: ${unused.length}`);
for (const name of unused) console.log(`  unused: ${name}`);
process.exitCode = unused.length ? 1 : 0;
