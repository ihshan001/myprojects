import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProduct, completeSale, createDemo, partialRefundSale, refundSale } from './domain.ts';
import { quoteReturn, returnedQuantities } from './returns.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';

test('partial returns allocate discount and tax exactly, restock selectively and round-trip', async () => {
  let store = addProduct(createDemo(false), { name: 'A', category: 'G', price: 101, cost: 0, stock: 3, color: 'peach', icon: 'package' });
  const a = store.products[0];
  store = addProduct(store, { name: 'B', category: 'G', price: 57, cost: 0, stock: 2, color: 'peach', icon: 'package' });
  const b = store.products[0];
  store = completeSale(store, [{ productId: a.id, quantity: 3, discountPerItem: 1 }, { productId: b.id, quantity: 2 }], 'Cash', new Date('2026-01-01T00:00:00Z'), 13, 750);
  const sale = store.sales[0]; const before = store;
  const one = [{ saleItemIndex: 0, quantity: 1, restock: true }, { saleItemIndex: 1, quantity: 1, restock: false }];
  const quote = quoteReturn(sale, [], one);
  store = partialRefundSale(store, sale.id, one, 'Damaged', new Date('2026-01-02T00:00:00Z'));
  assert.equal(store.refunds![0].amount, quote.amount);
  assert.equal(store.products.find(p => p.id === a.id)!.stock, 1);
  assert.equal(store.products.find(p => p.id === b.id)!.stock, 0);
  assert.equal(store.movements.filter(m => m.reason === 'return').length, 1);
  assert.equal(before.refunds, undefined);
  assert.deepEqual(returnedQuantities(sale, store.refunds!), [1, 1]);
  assert.throws(() => partialRefundSale(store, sale.id, [{ saleItemIndex: 0, quantity: 3, restock: true }], 'Too many'), /quantities/);
  assert.throws(() => partialRefundSale(store, sale.id, [], 'None'), /Choose/);
  assert.throws(() => partialRefundSale(store, sale.id, [one[0], one[0]], 'Duplicate'), /different/);
  const copied = await importDemoBackup(await exportDemoBackup(store));
  assert.deepEqual(copied.store.refunds, store.refunds);
  await assert.rejects(exportDemoBackup({ ...store, refunds: [{ ...store.refunds![0], amount: quote.amount + 1 }] }));
  await assert.rejects(exportDemoBackup({ ...store, movements: store.movements.filter(m => m.reason !== 'return') }));
  store = partialRefundSale(store, sale.id, [{ saleItemIndex: 0, quantity: 2, restock: true }, { saleItemIndex: 1, quantity: 1, restock: true }], 'Remaining');
  assert.equal(store.refunds!.reduce((sum, refund) => sum + refund.amount, 0), sale.total);
  assert.deepEqual(returnedQuantities(sale, store.refunds!), [3, 2]);
  assert.equal(store.products.find(p => p.id === a.id)!.stock, 3);
  assert.equal(store.products.find(p => p.id === b.id)!.stock, 1);
  assert.throws(() => partialRefundSale(store, sale.id, [{ saleItemIndex: 0, quantity: 1, restock: true }], 'Again'), /quantities/);
  await importDemoBackup(await exportDemoBackup(store));
});

test('repeated one-unit refunds exactly exhaust every possible rounded total', () => {
  for (let price = 1; price <= 15; price++) for (let qty = 1; qty <= 5; qty++) for (let discount = 0; discount <= Math.min(3, price * qty); discount++) {
    let store = addProduct(createDemo(false), { name: 'A', category: 'G', price, cost: 0, stock: qty, color: 'peach', icon: 'package' });
    store = completeSale(store, [{ productId: store.products[0].id, quantity: qty }], 'Cash', new Date(), discount, 750);
    const sale = store.sales[0];
    for (let n = 0; n < qty; n++) store = partialRefundSale(store, sale.id, [{ saleItemIndex: 0, quantity: 1, restock: false }], 'Test');
    assert.equal(store.refunds!.reduce((sum, r) => sum + r.amount, 0), sale.total);
  }
});

test('legacy full refunds prevent further returns; zero-total returns are counted by quantity', async () => {
  let store = createDemo(); const p = store.products[0];
  store = completeSale(store, [{ productId: p.id, quantity: 1 }], 'Cash');
  const sale = store.sales[0];
  const legacy = refundSale(store, sale.id, 'Original');
  assert.equal(legacy.refunds![0].items, undefined);
  assert.deepEqual(returnedQuantities(sale, legacy.refunds!), [1]);
  assert.throws(() => partialRefundSale(legacy, sale.id, [{ saleItemIndex: 0, quantity: 1, restock: true }], 'Again'), /quantities/);
  await importDemoBackup(await exportDemoBackup(legacy));
  let free = createDemo(); const freeProduct = free.products[0];
  free = completeSale(free, [{ productId: freeProduct.id, quantity: 1, discountPerItem: freeProduct.price }], 'Cash');
  free = partialRefundSale(free, free.sales[0].id, [{ saleItemIndex: 0, quantity: 1, restock: false }], 'Free return');
  assert.equal(free.refunds![0].amount, 0);
  assert.deepEqual(returnedQuantities(free.sales[0], free.refunds!), [1]);
  await importDemoBackup(await exportDemoBackup(free));
});
