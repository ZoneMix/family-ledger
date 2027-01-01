// demo/spending.js: what the Parkers earn and spend, month by month, in whole units.
// An entry: { date, account, payee, category, amount, to, parts }. to is the account a
// transfer goes to; parts are those of a split entry.

import { daysIn, monthsBefore } from '../src/calendar.js';

export const MONTHS_BACK = 7;   // full months before this one

const CARD = 'Credit Card';

// ── What comes back every month: [day, account, payee, category, amount, account it goes to] ──
const FIXED = [
  [1, 'Checking', 'Brightside Design Co', 'Income', 3000],
  [1, 'Checking', 'Fern & Finch Bakery', 'Income', 1800],
  [1, 'Checking', 'Oakwood Apts', 'Rent', -1450],
  [4, CARD, 'Streamflix', 'Fun Money', -15.99],
  [5, 'Checking', 'NetStream Internet', 'Internet', -60],
  [6, 'Checking', 'Wireless Plus', 'Phone', -45],
  [8, 'Checking', 'SafeDrive Insurance', 'Car Insurance', -110],
  [10, 'Checking', null, 'Car Payment', -240, 'Car Loan'],
  [28, 'Car Loan', 'Loan interest', null, -31.4],
];
const FREELANCE = [22, 'Checking', 'Freelance work', 'Income', 180];

// ── What varies, by months ago: how much of its budget each category took ──
// A category never goes below zero in an earlier month, so nothing has to be made up for.
const BUDGET = { Electric: 95, Groceries: 600, 'Eating Out': 150, Gas: 200, Clothes: 140, 'Fun Money': 234 };
const SHARES = {
  Electric: [1.05, 1.1, 1.04, 0.96, 0.9, 0.94, 0.98],
  Groceries: [1.03, 1.08, 0.9, 1.02, 0.97, 1.04, 0.93],
  'Eating Out': [1.08, 1.06, 0.86, 1.05, 0.95, 1.1, 0.9],
  Gas: [1.08, 0.92, 1, 1.05, 0.9, 1.02, 0.96],
  Clothes: [0.6, 0.8, 1.3, 0.7, 0.9, 1.2, 0.4],
  'Fun Money': [1.05, 0.95, 0.8, 1.2, 0.9, 1.1, 0.7],
};
// When, where and how large a part of the month's amount.
const VISITS = {
  Electric: [[3, 'City Water & Power', 1]],
  Groceries: [[2, 'Grocery Mart', 0.19], [7, 'Grocery Mart', 0.14], [12, 'SuperMart', 0.22], [18, 'Grocery Mart', 0.16], [23, 'Grocery Mart', 0.18], [27, 'SuperMart', 0.11]],
  'Eating Out': [[3, 'Corner Coffee', 0.05], [9, 'The Pizza Place', 0.24], [11, 'Corner Coffee', 0.06], [16, 'Noodle Corner', 0.27], [21, 'Corner Coffee', 0.05], [26, 'The Pizza Place', 0.33]],
  Gas: [[6, 'Gas & Go', 0.26], [13, 'Gas & Go', 0.23], [20, 'Gas & Go', 0.27], [27, 'Gas & Go', 0.24]],
  Clothes: [[14, 'Thrift & Thread', 0.62], [24, 'Second Spin', 0.38]],
  'Fun Money': [[9, 'Maple Street Cinema', 0.18], [13, 'Hilltop Hardware', 0.34], [19, 'Bluebird Books', 0.2], [25, 'Riverside Climbing', 0.28]],
};
// Once in a while: [months ago, day, account, payee, category, amount].
const OCCASIONS = [
  [6, 12, CARD, 'Thistle Florist', 'Gifts', -48], [4, 18, CARD, 'Toy Chest', 'Gifts', -86.4], [2, 9, CARD, 'Toy Chest', 'Gifts', -132.25],
  [3, 11, 'Savings', 'Pinewood Cabins', 'Vacation', -1240], [3, 14, 'Savings', 'Coastline Rail', 'Vacation', -386.5],
];
const INDEX_FUND = [205, 160, -85, 310, 240, -120, 190];   // by months ago, on the last day

// ── This month, planned to its end: only what is due by today is there ──
const THIS_MONTH = [
  [2, CARD, 'Grocery Mart', 'Groceries', -96.18], [7, CARD, 'Grocery Mart', 'Groceries', -71.42], [12, CARD, 'Grocery Mart', 'Groceries', -104.9], [18, CARD, 'Grocery Mart', 'Groceries', -82.37], [24, CARD, 'Grocery Mart', 'Groceries', -88.05],
  [3, 'Checking', 'City Water & Power', 'Electric', -91.6],
  [3, CARD, 'Corner Coffee', 'Eating Out', -6.75], [11, CARD, 'Corner Coffee', 'Eating Out', -8.2], [16, CARD, 'Noodle Corner', 'Eating Out', -31.6], [21, CARD, 'Corner Coffee', 'Eating Out', -6.75],
  [6, CARD, 'Gas & Go', 'Gas', -34.1], [16, CARD, 'Gas & Go', 'Gas', -36.85], [26, CARD, 'Gas & Go', 'Gas', -33.2],
  [9, CARD, 'Maple Street Cinema', 'Fun Money', -28.5], [13, CARD, 'Hilltop Hardware', 'Fun Money', -41.3], [21, CARD, 'Bluebird Books', 'Fun Money', -22.8],
];
// What there is to look at and to do, by days ago. In the first days of a month they
// stand on the 1st, so none of them slips into the month before.
const LATELY = [
  [0, 'Checking', 'Hilltop Hardware', null, -46.18], [1, CARD, 'Maple Street Cinema', null, -31.5], [2, CARD, 'Juniper Pharmacy', null, -18.64],
  [4, CARD, 'Gas & Go', 'Gas', -38.4], [4, CARD, 'Gas & Go', 'Gas', -38.4],
  [5, CARD, 'Thrift & Thread', 'Clothes', 24], [7, CARD, 'Thrift & Thread', 'Clothes', -163.68],
];
const SPLIT = { daysAgo: 6, amount: -84.12, parts: [{ category: 'Groceries', amount: -61.4 }, { category: 'Clothes', amount: -22.72 }] };
const DINNER = { daysAgo: 3, spentInAll: 173.45 };   // takes Eating Out 23.45 past its 150

const round = (units) => Math.round(units * 100) / 100;
const totalOf = (entries, test) => round(entries.filter(test).reduce((sum, e) => sum + e.amount, 0));

const entry = (month) => ([day, account, payee, category, amount, to]) => ({
  date: `${month}-${String(Math.min(day, daysIn(month))).padStart(2, '0')}`, account, payee, category, amount, ...(to && { to }),
});

// The visits of a category in a month, which come to exactly its amount.
function visits(category, back) {
  const total = round(BUDGET[category] * SHARES[category][back - 1]);
  const amounts = VISITS[category].slice(0, -1).map(([, , part]) => round(total * part));
  const last = round(total - amounts.reduce((sum, a) => sum + a, 0));
  return VISITS[category].map(([day, payee], i) => [day, category === 'Electric' ? 'Checking' : CARD, payee, category, -(amounts[i] ?? last)]);
}

function earlierMonth(month, back) {
  const at = entry(month);
  return [
    ...FIXED, FREELANCE, ...Object.keys(VISITS).flatMap(category => visits(category, back)),
    ...OCCASIONS.filter(([ago]) => ago === back).map(([, ...line]) => line),
    [31, 'Index Fund', 'Market change', null, INDEX_FUND[back - 1]],
  ].map(at);
}

function thisMonth(today) {
  const month = today.slice(0, 7);
  const day = Number(today.slice(8, 10));
  const ago = (days) => Math.max(1, day - days);
  const at = entry(month);
  const due = [...FIXED, ...THIS_MONTH].filter(([d]) => d <= day).map(at);
  const eatenOut = -totalOf(due, e => e.category === 'Eating Out');
  return [
    ...due, ...LATELY.map(([days, ...line]) => at([ago(days), ...line])),
    at([ago(DINNER.daysAgo), CARD, 'The Pizza Place', 'Eating Out', -round(DINNER.spentInAll - eatenOut)]),
    { ...at([ago(SPLIT.daysAgo), CARD, 'SuperMart', null, SPLIT.amount]), parts: SPLIT.parts },
  ];
}

// What is put aside goes to Savings on the 2nd, and the card is paid for the month before
// on the 20th.
function betweenAccounts(month, back, cardBefore) {
  const lines = [
    [2, 'Checking', null, null, back ? -1640 : -1310, 'Savings'],
    [20, 'Checking', null, null, cardBefore, CARD],
  ];
  return lines.map(entry(month));
}

// { entries, arriving }: everything up to today, and the entry that the next bank sync
// brings. today: 'YYYY-MM-DD'.
export function monthsOfEntries(today) {
  const now = today.slice(0, 7);
  let cardBefore = -500;
  const all = [];
  for (let back = MONTHS_BACK; back >= 0; back -= 1) {
    const month = monthsBefore(now, back);
    const own = back ? earlierMonth(month, back) : thisMonth(today);
    all.push(...own, ...betweenAccounts(month, back, cardBefore));
    cardBefore = totalOf(own, e => e.account === CARD);
  }
  return {
    entries: all.filter(e => e.date <= today),
    arriving: { date: today, account: CARD, payee: 'Grocery Mart', category: 'Groceries', amount: -52.36 },
  };
}
