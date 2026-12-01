/**
 * Bulk price arithmetic. A rounding bug here changes every price in a shop at
 * once, and the owner will not notice until a customer does.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

/** The same expression the bulk-edit screen uses. */
function newPrice(priceMinor: number, mode: 'percent' | 'add' | 'set', inputMinor: number): number {
  if (mode === 'percent') return Math.max(0, Math.round(priceMinor * (1 + inputMinor / 100)));
  if (mode === 'add') return Math.max(0, priceMinor + inputMinor);
  return Math.max(0, inputMinor);
}

test('a 10% rise on an exact price stays exact', () => {
  assert.equal(newPrice(100000, 'percent', 10), 110000);
});

test('a percentage rise rounds to the nearest cent, never producing fractions', () => {
  // 333.33 + 7.5% = 358.329... which must not become 35832.9
  const out = newPrice(33333, 'percent', 7.5);
  assert.equal(Number.isInteger(out), true);
  assert.equal(out, 35833);
});

test('a percentage cut can reach zero but never negative', () => {
  assert.equal(newPrice(10000, 'percent', -100), 0);
  assert.equal(newPrice(10000, 'percent', -150), 0, 'an over-cut must clamp at zero');
});

test('adding a fixed amount cannot drive the price below zero', () => {
  assert.equal(newPrice(5000, 'add', -9000), 0);
  assert.equal(newPrice(5000, 'add', 2500), 7500);
});

test('setting a fixed price ignores the old price', () => {
  assert.equal(newPrice(99999, 'set', 12345), 12345);
  assert.equal(newPrice(1, 'set', 0), 0);
});

test('a zero price is allowed but a negative set is clamped', () => {
  assert.equal(newPrice(500, 'set', -100), 0);
});
