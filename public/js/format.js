// Money, shares and dates as text, in the currency and locale of the server's settings.
// The words of the app are English, so month names are too; the locale decides which of
// day and month comes first. Every figure goes through the "hide amounts" mask here.
//
// Amounts are Actual's: whole numbers, 100 to the unit, whatever the currency.
import { monthShort } from './month-nav.js';
import { mask } from './privacy.js';

const DEFAULT = { locale: 'en-US', currency: 'USD' };
const MAX_DIGITS = 2;                 // Actual keeps no more, not even of a dinar
const HEADLINE_WHOLE = 100000;        // from 1,000 up, a headline drops what is after the point
const DIGIT = /\p{Nd}/gu;

function formatsFor({ locale, currency }) {
  const style = { style: 'currency', currency };
  const own = new Intl.NumberFormat(locale, style).resolvedOptions().maximumFractionDigits;
  const digits = Math.min(MAX_DIGITS, own);
  const fixed = (n) => ({ minimumFractionDigits: n, maximumFractionDigits: n });
  const dayParts = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).formatToParts().map(p => p.type);
  return {
    locale, currency,
    exact: new Intl.NumberFormat(locale, { ...style, ...fixed(digits) }),
    whole: new Intl.NumberFormat(locale, { ...style, ...fixed(0) }),
    plain: new Intl.NumberFormat(locale, fixed(digits)),
    share: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }),
    clock: new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }),
    isDayFirst: dayParts.indexOf('day') < dayParts.indexOf('month'),
  };
}

let f = formatsFor(DEFAULT);

// { locale, currency } as the server sends them. A typo in either must not take the page
// down, so the last good pair stays.
export function useLocale({ locale, currency }) {
  if (locale === f.locale && currency === f.currency) return;
  try {
    f = formatsFor({ locale, currency });
  } catch (err) {
    console.warn(`LOCALE ${locale} or CURRENCY ${currency} is not valid, showing ${f.currency}:`, err.message);
  }
}

// A real minus sign: the hyphen is too short to read as one beside a figure.
const text = (format, units) => format.format(units || 0).replace('-', '−');

export const money = (cents) => mask(text(f.exact, cents / 100));
export const wholeMoney = (cents) => mask(text(f.whole, cents / 100));
export const headline = (cents) => (Math.abs(cents) >= HEADLINE_WHOLE ? wholeMoney(cents) : money(cents));
// A gain or loss always carries its sign; color comes second.
export const signedMoney = (cents) => `${cents > 0 ? '+' : ''}${wholeMoney(cents)}`;
// Net worth and goals come in whole units, unlike everything else.
export const wholeUnits = (units) => mask(text(f.whole, units));
export const percent = (ratio) => mask(text(f.share, ratio));

// Never masked, so only for text to search in.
export const openMoney = (cents) => text(f.exact, cents / 100);

// What stands for an amount nobody has uncovered: $###, ### €.
export const coveredMoney = () => f.whole.format(111).replace(DIGIT, '#');

const partOf = (format, type, value) => format.formatToParts(value).find(p => p.type === type)?.value || '';
export const decimalMark = () => partOf(f.exact, 'decimal', 1.1);
export const currencyCode = () => f.currency;
export const emptyAmount = () => f.plain.format(0);

// ── Dates ──────────────────────────────────────────────────
// '2026-12-05' -> 'Dec 5', or '5 Dec'
export function shortDate(iso) {
  if (!iso) return '';
  const [month, day] = [monthShort(iso), Number(iso.slice(8, 10))];
  return f.isDayFirst ? `${day} ${month}` : `${month} ${day}`;
}
export const longDate = (iso) => `${shortDate(iso)}${f.isDayFirst ? '' : ','} ${iso.slice(0, 4)}`;
// '2026-12' -> 'Dec ’26'
export const ymShort = (ym) => `${monthShort(ym)} ’${ym.slice(2, 4)}`;

// A moment, by the clock of the one who reads it.
export function momentText(iso) {
  const at = new Date(iso);
  const day = [at.getFullYear(), at.getMonth() + 1, at.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  return `${shortDate(day)}, ${f.clock.format(at)}`;
}

// ── Amounts someone types ──────────────────────────────────
const SPACES_AND_QUOTES = /[\s'’]/g;                              // group digits in some countries
const GROUPED = /^\d{1,3}(?:([.,])\d{2,3}(?:\1\d{2,3})*)?$/;   // India groups by 2 as well

// Digits of any script as 0 to 9, and the Arabic marks as the Latin ones.
function asLatin(typed) {
  const own = [...new Intl.NumberFormat(f.locale, { useGrouping: false }).format(9876543210)].reverse();
  return [...typed].map(c => (own.includes(c) ? own.indexOf(c) : c)).join('').replace('٫', '.').replaceAll('٬', ',');
}

function withoutCurrency(typed) {
  const names = [partOf(f.exact, 'currency', 1), f.currency];
  return names.reduce((left, name) => left.replace(name, ''), typed).replace(/\p{Sc}/u, '');
}

// '12.34', '1,200', '1.200,50 €', '−5' to cents, or null when it is not an amount. A mark
// before 1 or 2 last digits is the decimal mark in every country; before 3 it groups them,
// unless it is this locale's own decimal mark.
export function parseMoney(typed) {
  const clean = asLatin(withoutCurrency(String(typed ?? ''))).replace(SPACES_AND_QUOTES, '').replace('−', '-');
  const [, minus, units, mark = '', rest = ''] = /^(-?)(\d[\d.,]*?)(?:([.,])(\d{0,2}))?$/.exec(clean) || [];
  if (!units) return null;
  const [isWhole, groupMark] = /^\d+$/.test(units) ? [true] : GROUPED.exec(units) || [];
  if (!isWhole || (groupMark && groupMark === (mark || asLatin(decimalMark())))) return null;
  const cents = Number(units.replace(/[.,]/g, '')) * 100 + Number(rest.padEnd(2, '0'));
  return minus ? -cents : cents;
}
