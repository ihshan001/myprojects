/** Label layout must not print a wrong price or an unescaped product name. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLabelsHtml, escapeHtml, labelPrice } from '../.test-build/lib/labels.js';
import { distanceMetres, formatCoordinates, parseCoordinates } from '../.test-build/lib/geo.js';

test('price is formatted with the shop currency', () => {
  assert.equal(labelPrice(12500, 'LKR'), 'Rs 125.00');
  assert.equal(labelPrice(0, 'LKR'), 'Rs 0.00');
  assert.equal(labelPrice(999, 'USD'), '$ 9.99');
});

test('product names with markup cannot break the page', () => {
  const html = buildLabelsHtml(
    [{ name: '<script>alert(1)</script>', priceMinor: 100, currency: 'LKR' }],
    { size: '38x25', copies: 1, showPrice: true, showName: true, showSku: false, showBarcode: false },
  );
  assert.ok(!html.includes('<script>'), 'raw script tag leaked into the label');
  assert.ok(html.includes('&lt;script&gt;'));
  assert.equal(escapeHtml('a & b "c"'), 'a &amp; b &quot;c&quot;');
});

test('copies multiply the labels and an empty selection still renders sane html', () => {
  const opts = { size: '38x25' as const, copies: 3, showPrice: true, showName: true, showSku: false, showBarcode: false };
  const three = buildLabelsHtml([{ name: 'Rice 5kg', priceMinor: 250000, currency: 'LKR' }], opts);
  assert.equal((three.match(/class="cell"/g) ?? []).length, 3);
  const none = buildLabelsHtml([], opts);
  assert.ok(none.includes('No products selected'));
});

test('a label without a barcode does not render an empty strip', () => {
  const html = buildLabelsHtml(
    [{ name: 'Loose tea', priceMinor: 5000, currency: 'LKR', barcode: null }],
    { size: '38x25', copies: 1, showPrice: true, showName: true, showSku: false, showBarcode: true },
  );
  assert.ok(!html.includes('class="bc"'));
});

test('coordinates parse from the shapes people actually paste', () => {
  assert.deepEqual(parseCoordinates('6.9319, 79.8478'), { lat: 6.9319, lng: 79.8478 });
  assert.deepEqual(parseCoordinates('  6.9319 79.8478 '), { lat: 6.9319, lng: 79.8478 });
  assert.deepEqual(parseCoordinates('https://maps.google.com/?q=6.9319,79.8478'), { lat: 6.9319, lng: 79.8478 });
  assert.deepEqual(parseCoordinates('@6.9319,79.8478,17z'), { lat: 6.9319, lng: 79.8478 });
});

test('nonsense coordinates are rejected rather than clamped', () => {
  for (const bad of ['', 'somewhere', '91.0, 79.8', '6.9, 181', 'abc, def']) {
    assert.equal(parseCoordinates(bad), null, `accepted ${bad}`);
  }
});

test('distance between two known points is plausible', () => {
  // Kalmunai to Colombo is roughly 240 km.
  const d = distanceMetres({ lat: 7.4098, lng: 81.8340 }, { lat: 6.9271, lng: 79.8612 });
  assert.ok(d > 220_000 && d < 260_000, `got ${d}`);
  assert.equal(distanceMetres({ lat: 6.9, lng: 79.8 }, { lat: 6.9, lng: 79.8 }), 0);
});

test('formatting a coordinate pair keeps five decimals', () => {
  assert.equal(formatCoordinates(6.93194, 79.84781), '6.93194, 79.84781');
  assert.equal(formatCoordinates(NaN, 1), '');
});
