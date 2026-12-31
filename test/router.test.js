// Where an address leads (public/js/router.js), and which way the screens move on a phone
// (public/js/motion.js).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { wayOf } from '../public/js/motion.js';
import { PLACES, address, parseAddress } from '../public/js/router.js';

describe('an address', () => {
  const place = (hash, search) => parseAddress(hash, search).place;

  it('opens a place, and a row of it', () => {
    for (const { name } of PLACES) assert.deepEqual(parseAddress(`#/${name}`), { place: name, kind: '', id: '' });
    assert.deepEqual(parseAddress('#/budget/group/a%2Fb'), { place: 'budget', kind: 'group', id: 'a/b' });
    assert.deepEqual(parseAddress('#/entries/entry/x?month=2026-10'), { place: 'entries', kind: 'entry', id: 'x' });
  });

  it('still opens a month that was bookmarked in version 1', () => {
    assert.equal(place('', '?month=2026-10'), 'budget');
  });

  it('opens Home for no address, one it does not know and one cut short', () => {
    for (const hash of ['', '#', '#nothing', '#/nothing', '#__proto__', '#/constructor', '#/%E0%A4']) assert.equal(place(hash), 'home', hash);
    assert.deepEqual(parseAddress('#/budget/group/%E0%A4'), { place: 'budget', kind: 'group', id: '' });
  });

  it('reads back as it was written', () => {
    assert.deepEqual(parseAddress(`#/${address('budget', 'category', 'a b/c')}`), { place: 'budget', kind: 'category', id: 'a b/c' });
  });
});

describe('the places', () => {
  it('have a module each', () => {
    for (const { name } of PLACES) assert.ok(existsSync(new URL(`../public/screens/${name}/${name}.js`, import.meta.url)), name);
  });

  it('leave out goals and net worth until there are some', () => {
    const shown = (data) => PLACES.filter(p => !p.has || p.has(data)).map(p => p.name);
    assert.deepEqual(shown({ goals: [], networth: null }), ['home', 'budget', 'entries', 'accounts']);
    assert.deepEqual(shown({ goals: [{ funded: null, target: 100 }], networth: null }), ['home', 'budget', 'entries', 'accounts']);
    assert.deepEqual(shown({ goals: [{ funded: 0, target: 100 }], networth: {} }), ['home', 'budget', 'entries', 'accounts', 'goals', 'networth']);
  });
});

describe('the way a screen moves', () => {
  const isBar = (name) => ['home', 'budget', 'entries', 'rest'].includes(name);
  const screen = (path) => {
    const [name, kind = ''] = path.split('/');
    return { place: name, kind };
  };
  const way = (from, to, isBack = false) => wayOf(screen(from), screen(to), { isBack, isBar });

  it('is in to a row and out again', () => {
    assert.equal(way('budget', 'budget/group'), 'in');
    assert.equal(way('budget/group', 'budget', true), 'out');
  });

  it('is out on Back between 2 opened rows of 1 place', () => {
    assert.equal(way('budget/group', 'budget/category'), 'in');
    assert.equal(way('budget/category', 'budget/group', true), 'out');
  });

  it('is across between places of the bar, and in to a place under More', () => {
    assert.equal(way('home', 'budget'), 'across');
    assert.equal(way('rest', 'goals'), 'in');
    assert.equal(way('goals', 'rest', true), 'out');
  });
});
