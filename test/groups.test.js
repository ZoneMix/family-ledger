// The color and icon of a budget group, whatever a household calls it (public/js/groups.js).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { looksOf } from '../public/js/groups.js';

const colors = (names) => [...looksOf(names).values()].map(l => l.color);
const marks = (names) => [...looksOf(names).values()].map(l => l.mark);

describe('the look of a group', () => {
  it('follows a common word in its name', () => {
    const names = ['Household Bills', 'Groceries & Dining', 'Car', 'Car Insurance', 'Medical', 'Kids', 'Rainy Day', 'Brokerage', 'Streaming', 'Charity'];
    assert.deepEqual(colors(names), ['home', 'food', 'transport', 'insurance', 'health', 'personal', 'savings', 'investing', 'subscriptions', 'giving']);
    assert.deepEqual(marks(['Food']), ['g-food']);
  });

  it('does not see a word inside another one', () => {
    assert.deepEqual(marks(['Scarves', 'Carpentry', 'Parental']), ['g-envelope', 'g-envelope', 'g-envelope']);
  });

  it('gives a name without such a word a color nobody has, and an envelope', () => {
    const looks = looksOf(['Alpha', 'Food', 'Beta']);
    assert.equal(looks.get('Food').color, 'food');
    assert.equal(new Set(colors(['Alpha', 'Food', 'Beta'])).size, 3);
    assert.equal(looks.get('Alpha').mark, 'g-envelope');
  });

  it('gives 2 groups with the same word 1 icon but 2 colors', () => {
    const names = ['Home', 'Home projects'];
    assert.deepEqual(marks(names), ['g-home', 'g-home']);
    assert.equal(new Set(colors(names)).size, 2);
  });

  it('stays the same from month to month', () => {
    const names = ['Everyday', 'Food', 'Later', 'Someday'];
    assert.deepEqual(colors(names), colors([...names]));
    assert.deepEqual(colors(names), colors([...names, 'New one']).slice(0, 4));
  });

  it('is grey once there are more groups than colors', () => {
    const names = Array.from({ length: 13 }, (_, i) => `Pot ${i + 1}`);
    const given = colors(names);
    assert.equal(new Set(given.slice(0, 10)).size, 10);
    assert.deepEqual(given.slice(10), ['other', 'other', 'other']);
  });
});
