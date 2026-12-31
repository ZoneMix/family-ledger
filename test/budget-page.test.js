// The figures of Home and Budget: public/js/left-to-spend.js, month-lines.js,
// month-stack.js and pace-scale.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { leftToSpend, likelyByEnd, spendable } from '../public/js/left-to-spend.js';
import { monthLines, overspent, standing, wholeParts } from '../public/js/month-lines.js';
import { groupsThrough, stack } from '../public/js/month-stack.js';
import { monthScale, namedEnds, paceDomain } from '../public/js/pace-scale.js';

describe('left to spend', () => {
  it('shares what is left over the days to come, today included', () => {
    const s = leftToSpend({ budgeted: 90000, spent: 60000 }, 21, 30);
    assert.deepEqual([s.left, s.daysLeft, s.perDay], [30000, 10, 3000]);
  });

  it('counts only what is decided day to day, once base categories are named', () => {
    const totals = { budgeted: 300000, spent: 200000, discretionary: { budgeted: 90000, spent: 60000 } };
    assert.equal(spendable(totals).budgeted, 90000);
    assert.equal(spendable({ ...totals, discretionary: null }).budgeted, 300000);
  });

  it('says whether the month is on pace, but not in its first 2 days', () => {
    const pace = (spent, day) => leftToSpend({ budgeted: 30000, spent }, day, 30).pace;
    assert.deepEqual([pace(10000, 10), pace(12000, 10), pace(6000, 10), pace(9000, 2)], ['on', 'over', 'under', null]);
  });

  it('gives nothing for a day once it is spent', () => {
    assert.deepEqual([leftToSpend({ budgeted: 100, spent: 150 }, 5, 30)].map(s => [s.left, s.perDay, s.pace]), [[-50, 0, null]]);
  });

  it('looks ahead only while bills are not in the figure', () => {
    const totals = { budgeted: 300000, spent: 200000, discretionary: { budgeted: 90000, spent: 40000 } };
    assert.equal(likelyByEnd({ totals, day: 10, daysInMonth: 30 }), 120000);
    assert.equal(likelyByEnd({ totals: { ...totals, discretionary: null }, day: 10, daysInMonth: 30 }), null);
    assert.equal(likelyByEnd({ totals, day: 30, daysInMonth: 30 }), null);
  });
});

describe('how a category stands', () => {
  const at = (budgeted, spent, balance) => standing({ budgeted, spent, balance });

  it('is over only when nothing is left from earlier months either', () => {
    assert.deepEqual(at(10000, 12000, -2000), { is: 'over', cents: 2000 });
    assert.deepEqual(at(10000, 12000, 500), { is: 'covered', cents: 0 });
    assert.deepEqual(at(10000, 4000, 9000), { is: 'left', cents: 6000 });
  });

  it('names the worst first, and leaves out what rounding made', () => {
    const groups = [{ name: 'Table', categories: [{ id: 'a', balance: -500 }, { id: 'b', balance: -60 }, { id: 'c', balance: 100 }] }, { name: 'Rolling', categories: [{ id: 'd', balance: -900 }] }];
    assert.deepEqual(overspent(groups).map(c => [c.id, c.group]), [['d', 'Rolling'], ['a', 'Table']]);
  });
});

describe('whole amounts in a list', () => {
  it('add up to the rounded total over them', () => {
    const cents = [3340, 3330, 3330];
    assert.deepEqual(wholeParts(cents), [3400, 3300, 3300]);
    assert.equal(wholeParts([150, 150]).reduce((a, b) => a + b, 0), 300);
    assert.equal(wholeParts([-150, 250]).reduce((a, b) => a + b, 0), 100);
  });

  it('give a line to groups that are hidden in Actual but count in the total', () => {
    const groups = [{ id: 'g', name: 'Table', budgeted: 10000, spent: 5000, balance: 5000, categories: [] }];
    const lines = monthLines({ groups, totals: { budgeted: 12500, spent: 5000 } });
    assert.deepEqual(lines.map(l => [l.name, l.whole.budgeted]), [['Table', 10000], ['Hidden groups', 2500]]);
    assert.equal(monthLines({ groups, totals: { budgeted: 10000, spent: 5000 } }).length, 1);
  });
});

describe('the month, day by day', () => {
  const pace = { cumulative: [100, 150, 130], byGroup: [{ name: 'Table', days: [60, 50, 0] }, { name: 'Rolling', days: [40, 0, -20] }] };

  it('runs up to each group\'s total', () => {
    assert.deepEqual(groupsThrough(pace), [{ name: 'Table', through: [60, 110, 110] }, { name: 'Rolling', through: [40, 40, 20] }]);
  });

  it('stands on each other up to the month\'s own total', () => {
    const bands = stack(pace);
    assert.deepEqual(bands.at(-1).tops.map(Math.round), pace.cumulative);
    assert.deepEqual(bands[0].tops.map(Math.round), [60, 110, 110]);
  });

  it('keeps that total when a refund takes 1 group below zero', () => {
    const bands = stack({ cumulative: [80], byGroup: [{ name: 'Table', days: [100] }, { name: 'Rolling', days: [-20] }] });
    assert.deepEqual(bands.map(b => Math.round(b.tops[0])), [80, 80]);
  });

  it('has nothing to stand on below zero, or without groups', () => {
    assert.equal(stack({ cumulative: [-5], byGroup: [{ name: 'Table', days: [-5] }] }), null);
    assert.equal(stack({ cumulative: [0], byGroup: [] }), null);
  });
});

describe('the drawing', () => {
  it('has the budget as its top edge until the spending passes it', () => {
    assert.deepEqual(paceDomain({ cumulative: [50, 80], budgeted: 100 }), [0, 100]);
    assert.ok(paceDomain({ cumulative: [50, 180], budgeted: 100 })[1] > 180);
    assert.ok(paceDomain({ cumulative: [-50, 10], budgeted: 100 })[0] < -50);
  });

  it('finds the day under the pointer', () => {
    const s = monthScale({ width: 300, height: 200, pad: { t: 0, b: 0 }, days: 30, yDomain: [0, 100] });
    assert.deepEqual([s.dayAt(0), s.dayAt(151), s.dayAt(300)], [0, 15, 30]);
    assert.deepEqual([s.Y(0), s.Y(100)], [200, 0]);
  });

  it('names an end of the month only where today is not in its way', () => {
    assert.deepEqual([namedEnds(1, 30, 600), namedEnds(15, 30, 600), namedEnds(30, 30, 600)], [{ first: false, last: true }, { first: true, last: true }, { first: true, last: false }]);
  });
});
