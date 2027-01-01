// Which digits of the figure at the top roll when it changes (public/js/roll.js).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { changes } from '../public/js/roll.js';

// The new text with the digits that roll in brackets, each after the one it replaces.
const rolled = (from, to, mark = '.') => changes(from, to, mark).map(({ char, was }) => (was === null ? char : `[${was}>${char}]`)).join('');

describe('the digits that roll', () => {
  it('are only the ones that differ', () => {
    assert.equal(rolled('$1,234', '$1,239'), '$1,23[4>9]');
    assert.equal(rolled('$1,234', '$1,234'), '$1,234');
  });

  it('line up by their worth when the amount gets longer or shorter', () => {
    assert.equal(rolled('$995', '$1,005'), '$[>1],[9>0][9>0]5');
    assert.equal(rolled('$1,005', '$995'), '$[0>9][0>9]5');
    assert.equal(rolled('$999.50', '$1,000'), '$[>1],[9>0][9>0][9>0]');
  });

  it('line up when the currency stands behind the amount', () => {
    assert.equal(rolled('995,00 €', '1.005,00 €', ','), '[>1].[9>0][9>0]5,00 €');
    assert.equal(rolled('1.234 €', '1.334 €', ','), '1.[2>3]34 €');
  });

  it('line up where a currency has no decimals, or names itself with letters', () => {
    assert.equal(rolled('￥9,800', '￥10,200', ''), '￥[>1][9>0],[8>2]00');
    assert.equal(rolled('CHF 980.00', 'CHF 1’020.00'), 'CHF [>1]’[9>0][8>2]0.00');
  });

  it('never roll a sign or a mark', () => {
    assert.equal(rolled('$12', '−$12'), '−$12');
    assert.equal(rolled('−$1', '$12'), '$[>1][1>2]');
  });
});
