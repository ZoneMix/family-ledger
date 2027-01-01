// Month arithmetic, on the page (public/js/month-nav.js) and on the server (src/calendar.js).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MONTH_RE, canStep, monthLabel, monthShort, shiftMonth, toBudgetStatus } from '../public/js/month-nav.js';
import * as server from '../src/calendar.js';

describe('moving by months', () => {
  it('steps within a year and across year ends', () => {
    assert.equal(shiftMonth('2026-10', 1), '2026-11');
    assert.equal(shiftMonth('2026-12', 1), '2027-01');
    assert.equal(shiftMonth('2026-01', -1), '2025-12');
    assert.equal(shiftMonth('2026-10', -22), '2024-12');
  });

  it('goes back and ahead on the server too', () => {
    assert.equal(server.monthsBefore('2026-02', 3), '2025-11');
    assert.equal(server.monthsBefore('2026-11', -2), '2027-01');
    assert.equal(server.monthsBefore('2026-12', 0), '2026-12');
  });

  it('stops at either end of what Actual has, and nowhere while that is unknown', () => {
    const bounds = { first: '2026-07', last: '2026-12' };
    assert.ok(canStep('2026-11', 1, bounds));
    assert.ok(!canStep('2026-12', 1, bounds));
    assert.ok(canStep('2026-08', -1, bounds));
    assert.ok(!canStep('2026-07', -1, bounds));
    assert.ok(canStep('2026-12', 1, null));
  });
});

describe('a month as text', () => {
  it('is only YYYY-MM, on the page and on the server', () => {
    for (const re of [MONTH_RE, server.MONTH_RE]) {
      for (const ok of ['2026-01', '2026-10', '2026-12']) assert.ok(re.test(ok), ok);
      for (const bad of ['2026-00', '2026-13', '2026-1', '26-10', '2026-10-01', '', '2026-1a']) assert.ok(!re.test(bad), bad);
    }
  });

  it('has a name, from a month or a day in it', () => {
    assert.equal(monthLabel('2026-11'), 'November 2026');
    assert.equal(monthShort('2026-09-30'), 'Sep');
  });

  it('ends on its own last day, in a leap year as well', () => {
    assert.deepEqual(['2026-02', '2028-02', '2026-04', '2026-12'].map(server.lastDay), ['2026-02-28', '2028-02-29', '2026-04-30', '2026-12-31']);
  });
});

describe('the day it is', () => {
  it('is the day where the household lives, not the day in UTC', () => {
    const lateInMarch = new Date('2026-04-01T03:30:00Z');
    assert.deepEqual(server.dayIn('America/Chicago', lateInMarch), { month: '2026-03', year: 2026, monthNum: 3, day: 31, daysInMonth: 31 });
    assert.deepEqual(server.dayIn('Asia/Tokyo', lateInMarch), { month: '2026-04', year: 2026, monthNum: 4, day: 1, daysInMonth: 30 });
  });
});

describe('money without a job', () => {
  it('is said in words, below zero too', () => {
    assert.deepEqual([-20000, 5000, 0].map(toBudgetStatus), ['Overbudgeted', 'Left to budget', 'All budgeted']);
  });
});
