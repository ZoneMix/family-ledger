// Tests for public/js/month-nav.js (pure, shared with the browser).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canStep, monthLabel, monthTense, parseMonthParam, shiftMonth, toBudgetStatus, urlForMonth,
} from '../public/js/month-nav.js';

describe('parseMonthParam', () => {
  it('reads a valid ?month=', () => {
    assert.equal(parseMonthParam('?month=2026-11'), '2026-11');
    assert.equal(parseMonthParam('?x=1&month=2026-12'), '2026-12');
  });
  it('ignores absent or malformed values', () => {
    for (const s of ['', '?', '?month=', '?month=2026-13', '?month=2026-1', '?month=%3Cscript%3E']) {
      assert.equal(parseMonthParam(s), null, s);
    }
  });
});

describe('shiftMonth', () => {
  it('steps within a year and across year ends', () => {
    assert.equal(shiftMonth('2026-10', 1), '2026-11');
    assert.equal(shiftMonth('2026-12', 1), '2027-01');
    assert.equal(shiftMonth('2026-01', -1), '2025-12');
    assert.equal(shiftMonth('2026-10', -22), '2024-12');
  });
});

describe('monthLabel / monthTense', () => {
  it('names the month', () => {
    assert.equal(monthLabel('2026-11'), 'November 2026');
  });
  it('places a month against today', () => {
    assert.equal(monthTense('2026-10', '2026-10'), 'current');
    assert.equal(monthTense('2026-09', '2026-10'), 'past');
    assert.equal(monthTense('2026-12', '2026-10'), 'future');
  });
});

describe('canStep', () => {
  const bounds = { first: '2026-07', last: '2026-12' };
  it('stops at either end of the bounds', () => {
    assert.ok(canStep('2026-11', 1, bounds));
    assert.ok(!canStep('2026-12', 1, bounds));
    assert.ok(canStep('2026-08', -1, bounds));
    assert.ok(!canStep('2026-07', -1, bounds));
  });
  it('allows any step without bounds', () => {
    assert.ok(canStep('2026-12', 1, null));
  });
});

describe('urlForMonth', () => {
  const base = 'http://localhost:3100/';
  it('sets ?month= for another month and keeps other params and the hash', () => {
    assert.equal(urlForMonth(`${base}?a=1#x`, '2026-11', '2026-10'), `${base}?a=1&month=2026-11#x`);
  });
  it('drops ?month= for the current month', () => {
    assert.equal(urlForMonth(`${base}?month=2026-11`, null, '2026-10'), base);
    assert.equal(urlForMonth(`${base}?month=2026-10`, '2026-10', '2026-10'), base);
  });
});

describe('toBudgetStatus', () => {
  it('says overbudgeted in words and with a minus sign', () => {
    assert.deepEqual(toBudgetStatus(-20000), { tone: 'over', sign: '−', label: 'Overbudgeted' });
  });
  it('says what is left, or that every dollar is budgeted', () => {
    assert.equal(toBudgetStatus(5000).label, 'Left to budget');
    assert.equal(toBudgetStatus(5000).sign, '');
    assert.equal(toBudgetStatus(0).label, 'Every dollar budgeted');
    assert.equal(toBudgetStatus(undefined).tone, 'even');
  });
});
