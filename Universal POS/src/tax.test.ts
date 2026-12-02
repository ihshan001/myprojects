import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCart, completeSale, createDemo, refundSale } from './domain.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';

test('additional tax is rounded in integer cents after discounts and preserved on sale and refund', async () => {
  let store = createDemo(); const p = store.products[0]; const cart = [{ productId: p.id, quantity: 1, discountPerItem: 1 }];
  const calc = calculateCart(store, cart, 1, 1250);
  assert.equal(calc.tax, 31250);
  assert.equal(calc.total, 281248);
  store = completeSale(store, cart, 'Cash', new Date('2026-01-01T00:00:00Z'), 1, 1250);
  assert.equal(store.sales[0].taxRateBps, 1250);
  assert.equal(store.sales[0].tax, calc.tax);
  assert.equal(store.sales[0].payments![0].amount, calc.total);
  const restored = await importDemoBackup(await exportDemoBackup(store));
  assert.deepEqual(restored.store.sales[0], JSON.parse(JSON.stringify(store.sales[0])));
  const refund = refundSale(store, store.sales[0].id, 'Test');
  assert.equal(refund.refunds![0].amount, calc.total);
  await assert.rejects(exportDemoBackup({ ...store, sales: [{ ...store.sales[0], tax: 0 }] }));
  await assert.rejects(exportDemoBackup({ ...store, sales: [{ ...store.sales[0], taxRateBps: undefined }] }));
});

test('tax validation rejects invalid rates and overflows, with half-up rounding', () => {
  const store = createDemo(); const p = { ...store.products[0], price: 1 }; const one = { ...store, products: [p] }; const cart = [{ productId: p.id, quantity: 1 }];
  assert.equal(calculateCart(one, cart, 0, 5000).tax, 1);
  for (const rate of [-1, 10001, 1.5, NaN]) assert.throws(() => calculateCart(one, cart, 0, rate), /tax rate/);
  const expensive = { ...one, products: [{ ...p, price: Number.MAX_SAFE_INTEGER }] };
  assert.throws(() => calculateCart(expensive, cart, 0, 10000), /too large/);
});
