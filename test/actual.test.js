// The direct connection, over a stand-in for the engine: src/actual.js.
import './stand-ins.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const { connect } = await import('../src/actual.js');
const { actual } = await connect({});
const ids = (entries) => entries.map(e => e.id).sort();

describe('reading through the engine', () => {
  it('ends a month on its last day, with split entries and their parts', async () => {
    assert.deepEqual(ids(await actual.entriesBetween('2026-10-01', '2026-10-31')), ['t2', 't3', 't3a', 't3b']);
  });

  it('finds the entries and parts of 1 category in a span', async () => {
    assert.deepEqual(ids(await actual.entriesInCategory('food', '2026-10-01', '2026-10-31')), ['t2', 't3a']);
  });

  it('gives the newest entries first, as many as asked for', async () => {
    assert.deepEqual((await actual.recentEntries(2)).map(e => e.id), ['t4', 't3a']);
  });

  it('adds up every account, counting a split once and an empty account as 0', async () => {
    assert.deepEqual((await actual.accounts()).map(a => a.balance), [-1000, 5000, 0]);
  });

  it('finds 1 entry, split or not, and none', async () => {
    assert.equal((await actual.entry('t3')).amount, -700);
    assert.equal(await actual.entry('nope'), null);
  });
});

describe('changing through the engine', () => {
  it('moves an entry to another category', async () => {
    await actual.setCategory('t1', 'home');
    assert.deepEqual(ids(await actual.entriesInCategory('home', '2026-09-01', '2026-09-30')), ['t1']);
  });
});
