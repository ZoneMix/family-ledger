// The arithmetic of a split. Pure.
import { parseMoney } from './format.js';

const MIN_PARTS = 2;

// parts: [{ category, text }]. People type amounts without a sign; the entry's own goes
// back on every part. canSave needs two or more parts, each with a category and an amount,
// that add up to the entry.
export function splitState(amount, parts) {
  const sign = amount < 0 ? -1 : 1;
  const cents = parts.map(p => parseMoney(p.text));
  const left = Math.abs(amount) - cents.reduce((s, c) => s + Math.abs(c || 0), 0);
  const isComplete = parts.length >= MIN_PARTS && cents.every(Boolean) && parts.every(p => p.category);
  return {
    left, canSave: isComplete && left === 0,
    splits: parts.map((p, i) => ({ category: p.category || null, amount: cents[i] === null ? null : Math.abs(cents[i]) * sign })),
  };
}
