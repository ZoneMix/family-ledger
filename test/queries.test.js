// What Actual is asked: src/queries.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as queries from '../src/queries.js';

const ASKED = {
  recentEntries: queries.recentEntries(40),
  entriesBetween: queries.entriesBetween('2026-10-01', '2026-10-31'),
  entriesInCategory: queries.entriesInCategory('food', '2026-05-01', '2026-10-31'),
  entryById: queries.entryById('t1'),
  accountTotals: queries.accountTotals(),
};

// Every { $operator: … } object anywhere inside a filter.
function conditions(filter) {
  if (Array.isArray(filter)) return filter.flatMap(conditions);
  if (filter === null || typeof filter !== 'object') return [];
  const isCondition = Object.keys(filter).some(k => k.startsWith('$'));
  return [...(isCondition ? [filter] : []), ...Object.values(filter).flatMap(conditions)];
}

describe('a question to Actual', () => {
  it('has 1 operator in each condition, because Actual drops a second one', () => {
    assert.deepEqual(Object.keys(ASKED).sort(), Object.keys(queries).sort());
    for (const [name, { filter }] of Object.entries(ASKED)) {
      for (const c of conditions(filter)) assert.equal(Object.keys(c).length, 1, `${name}: ${JSON.stringify(c)}`);
    }
  });

  it('keeps both ends of a span of dates', () => {
    assert.deepEqual(ASKED.entriesBetween.filter.date, [{ $gte: '2026-10-01' }, { $lte: '2026-10-31' }]);
    assert.deepEqual(ASKED.entriesInCategory.filter.date, [{ $gte: '2026-05-01' }, { $lte: '2026-10-31' }]);
  });
});
