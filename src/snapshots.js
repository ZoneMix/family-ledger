// src/snapshots.js: net worth by month, kept in state/networth-snapshots.json. Every
// refresh writes the running month again, so a closed month keeps its last figure.

import fs from 'fs';
import path from 'path';

const FILENAME = 'networth-snapshots.json';

export function openSnapshots(stateDir, log) {
  const file = path.join(stateDir, FILENAME);
  let kept = null;
  const all = () => {
    if (kept) return kept;
    try {
      kept = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      kept = [];   // the first run, or a file nobody can read any more
    }
    return kept;
  };

  function save(entry) {
    const isNew = !all().some(s => s.ym === entry.ym);
    kept = isNew ? [...kept, entry] : kept.map(s => (s.ym === entry.ym ? entry : s));
    try {
      fs.mkdirSync(stateDir, { recursive: true });
      // Written beside it and renamed, so a crash cannot leave half a file.
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(kept, null, 1));
      fs.renameSync(`${file}.tmp`, file);
      if (isNew) log(`networth snapshot opened for ${entry.ym}`);
    } catch (err) {
      log('networth snapshot write failed (non-fatal):', err.message);
    }
  }

  return { all, save };
}
