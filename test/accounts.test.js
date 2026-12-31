// How the accounts are told apart and ordered: public/screens/accounts/account-kinds.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sorted } from '../public/screens/accounts/account-kinds.js';

const namesOf = (accounts) => Object.fromEntries(Object.entries(sorted(accounts)).map(([kind, list]) => [kind, list.map(a => a.name)]));

describe('the accounts', () => {
  it('put the most money first, and the card that owes most', () => {
    const accounts = [{ name: 'Checking', balance: 200 }, { name: 'Savings', balance: 900 }, { name: 'Store Card', balance: -50 }, { name: 'Credit Union Visa', balance: -400 }];
    assert.deepEqual(namesOf(accounts), { cash: ['Savings', 'Checking'], cards: ['Credit Union Visa', 'Store Card'], off: [] });
  });

  it('leave out an empty one, unless it stands off budget', () => {
    const accounts = [{ name: 'Old', balance: 0 }, { name: 'Pension', balance: 0, offbudget: true }];
    assert.deepEqual(namesOf(accounts), { cash: [], cards: [], off: ['Pension'] });
  });

  it('keep a loan with a card in its name among those off budget', () => {
    assert.deepEqual(namesOf([{ name: 'Card balance loan', balance: -100, offbudget: true }]).off, ['Card balance loan']);
  });
});
