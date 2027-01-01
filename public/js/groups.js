// Budget groups: whose color and whose icon is whose. Every household names its groups its
// own way, so a common English word in the name gives a group its look, and a group
// without one takes a color nobody has, in Actual's order. A look goes by name, never by
// size, so it is the same on every screen and in every month. The colors are in
// css/tokens.css, the icons in js/icons.js.
import { icon } from './icons.js';

// The first line that fits a name decides: "Car insurance" is insurance, not a car.
const WORDS = [
  ['insurance', /\b(insurances?|assurance)\b/i],
  ['investing', /\b(invest\w*|retire\w*|pensions?|brokerage)\b/i],
  ['savings', /\b(sav(e|ings?)|funds?|goals?|debts?|loans?|rainy day)\b/i],
  ['subscriptions', /\b(subscriptions?|streaming|memberships?)\b/i],
  ['health', /\b(health\w*|medical|doctors?|dent(al|ist)|pharmacy|fitness|wellness)\b/i],
  ['food', /\b(food|grocer\w*|dining|eating|restaurants?|meals?|kitchen)\b/i],
  ['transport', /\b(transport\w*|cars?|autos?|vehicles?|fuel|gas|commut\w*|travel)\b/i],
  ['home', /\b(homes?|hous(e|ing|ehold)|rent|mortgage|utilit(y|ies)|bills?|living)\b/i],
  ['giving', /\b(giving|gifts?|charit\w*|donat\w*)\b/i],
  ['personal', /\b(personal|fun|leisure|lifestyle|entertainment|hobb\w*|cloth\w*|shopping|kids?|child\w*|family|pets?|wants)\b/i],
];
const LOOKS = ['home', 'food', 'transport', 'insurance', 'health', 'subscriptions', 'personal', 'savings', 'investing', 'giving'];

// Not groups, but what an entry can be instead of one.
export const INCOME = 'Income';
export const NO_CATEGORY = 'No category';
export const SPLIT = 'Split entries';
export const TRANSFER = 'Transfer';
export const OTHER = 'Other';   // spending no visible group accounts for
const PLAIN = new Map([[INCOME, 'income'], [NO_CATEGORY, 'none'], [SPLIT, 'split'], [TRANSFER, 'moved'], [OTHER, 'g-other']]);

// Name -> { color, mark } for a budget's groups. Two groups with the same word share its
// icon but never its color. Pure.
export function looksOf(names) {
  const found = names.map(name => WORDS.find(([, words]) => words.test(name))?.[0]);
  const taken = new Set(found);
  const free = LOOKS.filter(look => !taken.has(look));
  return new Map(names.map((name, i) => {
    const isFirst = found[i] && found.indexOf(found[i]) === i;
    return [name, { color: isFirst ? found[i] : free.shift() || 'other', mark: found[i] ? `g-${found[i]}` : 'g-envelope' }];
  }));
}

let looks = new Map();
export const useGroups = (groups) => { looks = looksOf((groups || []).map(g => g.name)); };

// Anything that is not a visible group is grey, with its name beside it as always.
export const groupColor = (name) => `var(--g-${looks.get(name)?.color || 'other'})`;

// The group's icon in its color, always beside a name that says what it is.
export function groupIcon(name) {
  const mark = icon(looks.get(name)?.mark || PLAIN.get(name) || 'g-envelope');
  mark.style.color = looks.has(name) ? groupColor(name) : name === INCOME ? 'var(--blue)' : 'var(--ink-3)';
  return mark;
}
