// demo/build.js: `npm run demo:build`. Writes the demo to demo-site/ as plain files that
// run from any folder of any static host. The page answers itself (demo/transport.js), so
// there is no server and nothing leaves the browser.
//
// `npm run demo:build -- some/folder` writes it there instead, if that folder is empty.

import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TITLE } from './answers.js';
import { manifestFor, stampedWorker } from '../src/app-files.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OWN = join(ROOT, 'demo-site');
const IMPORT = /\bfrom '([^']+)'/g;
const out = process.argv[2] ? resolve(process.argv[2]) : OWN;

// A module and every module it needs, as paths from the repo's root.
async function modulesOf(path, found = new Set()) {
  if (found.has(path)) return found;
  found.add(path);
  const source = await readFile(join(ROOT, path), 'utf8');
  for (const [, target] of source.matchAll(IMPORT)) {
    if (!target.startsWith('.')) throw new Error(`${path} imports ${target}, which a browser does not have`);
    await modulesOf(relative(ROOT, join(ROOT, dirname(path), target)), found);
  }
  return found;
}

async function copy(from, to) {
  await mkdir(dirname(join(out, to)), { recursive: true });
  await cp(join(ROOT, from), join(out, to), { recursive: true });
}

// Only its own folder is ever cleared.
if (out === OWN) await rm(out, { recursive: true, force: true });
else if ((await readdir(out).catch(() => [])).length) throw new Error(`${out} is not empty`);

await copy('public', '.');
await rm(join(out, 'login.html'));
for (const path of await modulesOf('demo/answers.js')) await copy(path, path);
await copy('demo/transport.js', 'js/transport.js');
await writeFile(join(out, 'manifest.json'), JSON.stringify(manifestFor(TITLE)));
await writeFile(join(out, 'sw.js'), stampedWorker(out));   // last: its name covers the rest
console.log(`Written to ${out}. Any web server can serve it.`);
