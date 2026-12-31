// Amounts as text and back, in currencies and locales that write them differently.
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  coveredMoney, emptyAmount, headline, longDate, money, parseMoney, percent, shortDate, signedMoney, useLocale, wholeMoney, wholeUnits, ymShort,
} from '../public/js/format.js';
import { maskName, privacyOn, togglePrivacy } from '../public/js/privacy.js';

const US = { locale: 'en-US', currency: 'USD' };
// Intl puts a no-break space between an amount and its currency.
const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ');

beforeEach(() => useLocale(US));

describe('an amount', () => {
  const written = [
    ['en-US', 'USD', '$1,234.50', '$1,235'],
    ['de-DE', 'EUR', '1.234,50 €', '1.235 €'],
    ['en-GB', 'GBP', '£1,234.50', '£1,235'],
    ['ja-JP', 'JPY', '￥1,235', '￥1,235'],
    ['en-IN', 'INR', '₹1,234.50', '₹1,235'],
    ['fr-FR', 'EUR', '1 234,50 €', '1 235 €'],
  ];
  for (const [locale, currency, exact, whole] of written) {
    it(`is written the way ${locale} writes ${currency}`, () => {
      useLocale({ locale, currency });
      assert.equal(plain(money(123450)), exact);
      assert.equal(plain(wholeMoney(123450)), whole);
      assert.equal(plain(wholeUnits(1234.5)), whole);
    });
  }

  it('keeps 2 decimals at most, since Actual has no more', () => {
    useLocale({ locale: 'en-US', currency: 'KWD' });
    assert.equal(plain(money(123456)), 'KWD 1,234.56');
  });

  it('carries a real minus, and a plus only where one is asked for', () => {
    assert.equal(money(-500), '−$5.00');
    assert.deepEqual([12300, -12300, 0].map(signedMoney), ['+$123', '−$123', '$0']);
  });

  it('drops what is after the point in a headline from 1,000 up', () => {
    assert.deepEqual([99999, 100000, -123456].map(headline), ['$999.99', '$1,000', '−$1,235']);
  });

  it('is $0 when there is none', () => {
    assert.equal(money(undefined), '$0.00');
  });
});

describe('a wrong setting', () => {
  it('leaves the page as it was', (t) => {
    t.mock.method(console, 'warn', () => {});
    useLocale({ locale: 'not a locale', currency: 'USD' });
    useLocale({ locale: 'en-US', currency: 'dollars' });
    assert.equal(money(100), '$1.00');
  });
});

describe('dates and shares', () => {
  it('put the day where the locale has it', () => {
    assert.deepEqual([shortDate('2026-12-05'), longDate('2026-12-05'), ymShort('2026-12')], ['Dec 5', 'Dec 5, 2026', 'Dec ’26']);
    useLocale({ locale: 'en-GB', currency: 'GBP' });
    assert.deepEqual([shortDate('2026-12-05'), longDate('2026-12-05')], ['5 Dec', '5 Dec 2026']);
  });

  it('writes a share of 1 as 100%', () => {
    assert.deepEqual([percent(1), percent(0.125), percent(-0.02)], ['100%', '12.5%', '−2%']);
  });
});

describe('hidden amounts', () => {
  beforeEach(togglePrivacy);
  afterEach(togglePrivacy);

  it('keep their shape and lose every digit, in any script', () => {
    assert.ok(privacyOn());
    assert.deepEqual([money(123450), wholeMoney(-5000), percent(0.5)], ['$#,###.##', '−$##', '##%']);
    useLocale({ locale: 'ar-EG', currency: 'EGP' });
    assert.doesNotMatch(money(123450), /\p{Nd}/u);
  });

  it('hide the letters of a name as well', () => {
    assert.equal(maskName('Corner Coffee'), '###### ######');
  });

  it('say nothing about the size of a covered amount', () => {
    assert.equal(coveredMoney(), '$###');
    useLocale({ locale: 'de-DE', currency: 'EUR' });
    assert.equal(plain(coveredMoney()), '### €');
  });
});

describe('an amount someone types', () => {
  const read = (settings, pairs) => {
    useLocale(settings);
    for (const [typed, cents] of pairs) assert.equal(parseMoney(typed), cents, `${settings.locale}: ${typed}`);
  };

  it('is read with either decimal mark', () => {
    read(US, [['12.34', 1234], ['12,34', 1234], ['12', 1200], ['12.', 1200], ['12.5', 1250], ['$1,200.50', 120050], ['1,200', 120000], ['-5', -500], ['−5', -500]]);
    read({ locale: 'de-DE', currency: 'EUR' }, [['12,34', 1234], ['12.34', 1234], ['1.200,50 €', 120050], ['1.200', 120000], ['1 200,50', 120050]]);
  });

  it('is read with the group marks of India, Switzerland and France', () => {
    read({ locale: 'en-IN', currency: 'INR' }, [['1,23,456.50', 12345650], ['₹500', 50000]]);
    read({ locale: 'de-CH', currency: 'CHF' }, [["1'200.50", 120050], ['CHF 1’200.50', 120050]]);
    read({ locale: 'fr-FR', currency: 'EUR' }, [['1\u202f200,50 €', 120050]]);
  });

  it('is read in Arabic digits', () => {
    read({ locale: 'ar-EG', currency: 'EGP' }, [['١٢٫٥٠', 1250], ['12.50', 1250]]);
  });

  it('is nothing when it is not an amount', () => {
    read(US, [['', null], ['abc', null], ['1.2.3', null], ['12.345', null], ['1,20,0.5', null], [null, null]]);
  });

  it('starts from an example in the locale', () => {
    useLocale({ locale: 'de-DE', currency: 'EUR' });
    assert.equal(emptyAmount(), '0,00');
  });
});
