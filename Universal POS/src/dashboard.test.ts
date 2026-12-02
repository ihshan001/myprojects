import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemo, completeSale, type Sale } from './domain.ts';
import { todaysProductSummary } from './dashboard.ts';

test('today product summary groups variants, excludes earlier sales and labels gross units', () => {
  const store = createDemo();
  const product = store.products[0];
  const now = new Date('2026-06-10T12:00:00');
  const sale = completeSale(store, [{ productId: product.id, quantity: 2 }], [{ method: 'Cash', amount: product.price * 2 }], now).sales[0];
  const other: Sale = { ...sale, id: 'old', createdAt: new Date('2026-06-09T12:00:00').toISOString(), items: [{ ...sale.items[0], quantity: 9 }] };
  const additional: Sale = { ...sale, id: 'variant', items: [{ ...sale.items[0], name: 'Variant name', variantId: 'v', quantity: 1 }] };
  const result = todaysProductSummary([sale, other, additional], now, store.products);
  assert.equal(result.itemsSold, 3);
  assert.deepEqual(result.topProducts, [{ id: product.id, name: product.name, quantity: 3 }]);
  assert.equal(todaysProductSummary([other], now).itemsSold, 0);
});
