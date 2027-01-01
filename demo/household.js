// demo/household.js: Sam Parker's household. Every name and amount here is made up. The
// dates follow the day it is asked for, so the demo is never out of date, and whatever
// the app can show is there on any day of a month.

import { MONTHS_BACK, monthsOfEntries } from './spending.js';
import { firstDay, lastDay, monthsBefore } from '../src/calendar.js';

const cents = (units) => Math.round(units * 100);

export const ACCOUNTS = [
  { name: 'Checking', opening: 1900 },
  { name: 'Savings', opening: 2600 },
  { name: 'Credit Card', opening: -500 },
  { name: 'Index Fund', opening: 8200, offbudget: true },
  { name: 'Car Loan', opening: -9900, offbudget: true },
];

// A month's budget by category: what came in on the 1st, less the 150 that Sam has not
// budgeted yet.
export const GROUPS = [
  { name: 'Home', categories: { Rent: 1450, Electric: 95, Internet: 60, Phone: 45 } },
  { name: 'Food', categories: { Groceries: 600, 'Eating Out': 150 } },
  { name: 'Transport', categories: { Gas: 200, 'Car Insurance': 110, 'Car Payment': 240 } },
  { name: 'Personal', categories: { Clothes: 140, 'Fun Money': 250 } },
  { name: 'Savings', categories: { 'Emergency Fund': 1000, Vacation: 210, Gifts: 100 } },
];
// An earlier month budgeted those 150 as well, and the 180 of freelance work this month
// still waits for.
const EARLIER_VACATION = 540;
// What was in the accounts when Sam started: budgeted in the first month.
const AT_THE_START = { 'Emergency Fund': 3500, Vacation: 500 };

const PLAN = Object.assign({}, ...GROUPS.map(g => g.categories));

function budgetsOf(back) {
  const plan = back ? { ...PLAN, Vacation: EARLIER_VACATION } : PLAN;
  if (back < MONTHS_BACK) return plan;
  return { ...plan, ...Object.fromEntries(Object.entries(AT_THE_START).map(([name, units]) => [name, plan[name] + units])) };
}

const CAR = 12500;
// Net worth from before the entries begin, by months ago. The 13th has no record, as when
// the app was off for a month.
const BEFORE_ENTRIES = [
  [19, 6900], [18, 7450], [17, 8300], [16, 8150], [15, 9400], [14, 10100], [12, 11300], [11, 11050], [10, 12200], [9, 13350], [8, 13900],
];

// Every full month's net worth. A transfer only moves money, so it does not count.
function earlierNetWorth(month, entries) {
  const atTheEndOf = (ym) => CAR + entries.filter(e => !e.to && e.date <= lastDay(ym)).reduce((sum, e) => sum + e.amount, 0) / 100;
  const counted = Array.from({ length: MONTHS_BACK }, (_, i) => monthsBefore(month, MONTHS_BACK - i)).map(ym => ({ month: ym, total: atTheEndOf(ym) }));
  return [...BEFORE_ENTRIES.map(([back, total]) => ({ month: monthsBefore(month, back), total })), ...counted];
}

const goalsFor = (month) => [
  { id: 'emergency', name: 'Emergency fund', target: 15000, source: 'category', category: 'Emergency Fund', note: 'Three months of costs' },
  { id: 'vacation', name: 'Summer trip', target: 4000, source: 'category', category: 'Vacation', targetDate: monthsBefore(month, -5) },
  { id: 'car', name: 'Pay off the car', target: 12000, source: 'account-paydown', account: 'Car Loan', targetDate: monthsBefore(month, -31) },
  { id: 'laptop', name: 'New laptop', target: 1200, source: 'static', funded: 1200, note: 'Bought last month' },
];

// today: 'YYYY-MM-DD'. Amounts are cents, except in goals and networth, which are the
// config files of the app (goals.json, networth.json).
export function household(today) {
  const month = today.slice(0, 7);
  const start = monthsBefore(month, MONTHS_BACK);
  const openings = ACCOUNTS.map(a => ({
    date: firstDay(start), account: a.name, payee: 'Starting Balance', category: a.offbudget ? null : 'Starting Balances', amount: cents(a.opening),
  }));
  const { entries: listed, arriving } = monthsOfEntries(today);
  const toCents = (e) => ({ ...e, amount: cents(e.amount), parts: e.parts?.map(p => ({ ...p, amount: cents(p.amount) })) });
  const entries = [...openings, ...listed.map(toCents)];
  return {
    accounts: ACCOUNTS.map(({ name, offbudget = false }) => ({ name, offbudget })),
    incomeCategories: ['Income', 'Starting Balances'],
    groups: GROUPS.map(g => ({ name: g.name, categories: Object.keys(g.categories) })),
    budgets: Array.from({ length: MONTHS_BACK + 1 }, (_, back) => ({
      month: monthsBefore(month, back),
      byCategory: Object.fromEntries(Object.entries(budgetsOf(back)).map(([name, units]) => [name, cents(units)])),
    })),
    entries,
    // The feed that is stuck, and the entry it brings once it works again.
    stuck: { account: 'Credit Card', error: 'The bank wants a new sign-in', arriving: toCents(arriving) },
    baseCategories: [...Object.keys(GROUPS[0].categories), 'Car Insurance', 'Car Payment', ...Object.keys(GROUPS[4].categories)],
    goals: goalsFor(month),
    networth: { cars: [{ name: 'Family car', value: CAR }], asof: lastDay(monthsBefore(month, 3)) },
    earlierNetWorth: earlierNetWorth(month, entries),
  };
}
