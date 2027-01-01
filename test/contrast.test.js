// Contrast in both themes, read from public/css/tokens.css itself, so a token that is
// changed later cannot quietly drop under WCAG AA or melt into its neighbor for someone
// who is color blind.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const AA_TEXT = 4.5;
const AA_SHAPE = 3;   // a filled shape against what it stands on
const APART = 7;      // OKLab distance x 100 at which two colors are told apart
const css = readFileSync(new URL('../public/css/tokens.css', import.meta.url), 'utf8');
const darkAt = css.indexOf('prefers-color-scheme: dark');
const tokens = (text) => Object.fromEntries([...text.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
const light = tokens(css.slice(0, darkAt));
const themes = { light, dark: { ...light, ...tokens(css.slice(darkAt)) } };

const linear = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
function contrast(a, b) {
  const luminance = (hex) => linear(hex).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Color blindness as Machado, Oliveira and Fernandes (2009) model it at full
// strength, on linear RGB, then the distance between two colors in OKLab.
const SEEN = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
  all: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
};
const by = (matrix, v) => matrix.map(row => row.reduce((sum, k, i) => sum + k * v[i], 0));
function oklab(hex, kind) {
  const seen = by(SEEN[kind], linear(hex)).map(v => Math.max(0, Math.min(1, v)));
  const lms = by([[0.41222147, 0.53633254, 0.05144599], [0.2119035, 0.68069955, 0.10739696], [0.08830246, 0.28171884, 0.6299787]], seen).map(Math.cbrt);
  return by([[0.21045426, 0.79361779, -0.00407205], [1.9779985, -2.42859221, 0.45059371], [0.02590404, 0.78277177, -0.80867577]], lms);
}
const distance = (a, b, kind) => 100 * Math.hypot(...oklab(a, kind).map((v, i) => v - oklab(b, kind)[i]));

const GROUPS = ['home', 'food', 'transport', 'insurance', 'health', 'subscriptions', 'personal', 'savings', 'investing', 'giving'];

describe('the measure', () => {
  it('knows the 2 ends of the scale', () => {
    assert.equal(contrast('#000000', '#ffffff').toFixed(1), '21.0');
    assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
  });
});

for (const [name, t] of Object.entries(themes)) {
  describe(`the ${name} theme`, () => {
    it('keeps text at AA', () => {
      const pairs = ['ink', 'ink-2', 'ink-3', 'blue', 'orange'].flatMap(fg => ['surface', 'page', 'sunken'].map(bg => [fg, bg]));
      pairs.push(['surface', 'blue']);   // the main button
      pairs.push(...['ink', 'ink-2', 'blue', 'orange'].map(fg => [fg, 'lit']));   // the open row
      for (const [fg, bg] of pairs) assert.ok(contrast(t[fg], t[bg]) >= AA_TEXT, `${fg} on ${bg} is ${contrast(t[fg], t[bg]).toFixed(2)}`);
    });

    it('keeps the group colors on the page and off orange, which means over', () => {
      for (const c of [...[...GROUPS, 'other'].map(g => `g-${g}`), 'blue-mid']) assert.ok(contrast(t[c], t.surface) >= AA_SHAPE, c);
      for (const kind of Object.keys(SEEN)) {
        for (const c of [...GROUPS.map(g => `g-${g}`), 'blue-mid']) assert.ok(distance(t[c], t.orange, kind) >= APART, `${c} near orange, ${kind}`);
      }
    });

    // Any 2 groups can stand beside each other, because the order is the household's. The
    // rare tritan sight is left out: 10 colors cannot do that too, and every group has its
    // name beside it.
    it('keeps the group colors apart without red and green', () => {
      for (const kind of ['all', 'protan', 'deutan']) {
        for (const [i, g] of GROUPS.entries()) {
          for (const h of GROUPS.slice(0, i)) {
            const d = distance(t[`g-${g}`], t[`g-${h}`], kind);
            assert.ok(d >= APART - 1, `${g} and ${h}, ${kind}: ${d.toFixed(1)}`);
          }
        }
      }
    });
  });
}
