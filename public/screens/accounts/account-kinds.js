// What each account is. Actual has no account kinds, so the name says it. Pure, cents.
const MORTGAGE = /mortgage/i;
const CARD = /card|credit/i;

const isMortgage = (a) => MORTGAGE.test(a.name);
// An empty account in the budget is only noise; one beside it was put there on purpose.
const isShown = (a) => a.balance !== 0 || a.offbudget;
const kindOf = (a) => (a.offbudget ? 'off' : CARD.test(a.name) ? 'cards' : 'cash');

// { cash, cards, off }: the largest first, cards by what is owed.
export function sorted(accounts) {
  const of = (kind) => accounts.filter(a => isShown(a) && kindOf(a) === kind);
  return {
    cash: of('cash').sort((a, b) => b.balance - a.balance),
    cards: of('cards').sort((a, b) => a.balance - b.balance),
    off: of('off').sort((a, b) => b.balance - a.balance),
  };
}

// Everything but a mortgage, which is paid off over decades and says nothing about what
// could be used. hasMortgage: whether that left anything out.
export function liquid(accounts) {
  const counted = accounts.filter(a => !isMortgage(a));
  return { cents: counted.reduce((sum, a) => sum + a.balance, 0), hasMortgage: counted.length < accounts.length };
}
