import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { addProduct, addVariant, createDemo } from './domain.ts';
import { addSupplier, addPurchase, paySupplier, purchaseBalance } from './suppliers.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

function sample() {
  let store = addSupplier(createDemo(), ' Demo Supplier ', '', ' fictional ');
  store = addProduct(store, { name: 'Shirt', category: 'Clothing', price: 50000, cost: 20000, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  store = addVariant(store, store.products[0].id, { name: 'Medium', price: 50000, stock: 0, sku: '', barcode: '' });
  return store;
}
test('multi-item invoice atomically adds stock and supplier payments reduce balance', () => {
  const store = sample(); const supplier = store.suppliers![0]; const product = store.products[0]; const simple = store.products[1];
  const input = [{ productId: product.id, variantId: product.variants![0].id, quantity: 2, unitCost: 20000 }, { productId: simple.id, quantity: 3, unitCost: 10000 }];
  let next = addPurchase(store, supplier.id, ' INV-001 ', input, new Date('2026-01-01T00:00:00Z'));
  const purchase = next.purchases![0];
  assert.equal(purchase.total, 70000); assert.equal(purchaseBalance(purchase), 70000);
  assert.equal(next.products[0].stock, 2); assert.equal(next.products[0].variants![0].stock, 2); assert.equal(next.products[1].stock, simple.stock + 3);
  assert.equal(store.products[0].stock, 0); assert.equal(next.movements.filter(m => m.purchaseId === purchase.id).length, 2);
  next = paySupplier(next, purchase.id, 25000, 'Cash', 'Partial');
  assert.equal(purchaseBalance(next.purchases![0]), 45000);
  next = paySupplier(next, purchase.id, 45000, 'Bank transfer', 'Final');
  assert.equal(purchaseBalance(next.purchases![0]), 0);
  assert.throws(() => paySupplier(next, purchase.id, 1, 'Cash', ''), /payment/);
  assert.throws(() => addPurchase(next, supplier.id, 'inv-001', input), /already recorded/);
});
test('invalid lines and failed payments leave original snapshots unchanged', () => {
  const store = sample(), s = store.suppliers![0], p = store.products[1];
  const line = { productId: p.id, quantity: 1, unitCost: 100 };
  assert.throws(() => addPurchase(store, s.id, 'X', [line, line]), /once/);
  assert.throws(() => addPurchase(store, s.id, 'X', [{ ...line, quantity: 1.5 }]));
  assert.throws(() => addPurchase(store, s.id, 'X', [{ ...line, unitCost: 0 }]));
  assert.throws(() => addPurchase(store, s.id, 'X', [{ ...line, productId: 'missing' }]));
  assert.equal(store.purchases, undefined); assert.equal(store.products[1].stock, p.stock);
});
test('backups and repository reject broken purchase movements and support old stores', async () => {
  const base = sample(); const p = base.products[1];
  const next = addPurchase(base, base.suppliers![0].id, 'X', [{ productId: p.id, quantity: 2, unitCost: 100 }]);
  const restored = (await importDemoBackup(await exportDemoBackup(next))).store;
  assert.deepEqual(restored.purchases, next.purchases); assert.deepEqual(restored.movements, next.movements);
  assert.equal((await importDemoBackup(await exportDemoBackup(createDemo(false)))).store.purchases, undefined);
  await assert.rejects(exportDemoBackup({ ...next, movements: next.movements.filter(m => m.reason !== 'purchase') }));
  await assert.rejects(exportDemoBackup({ ...next, purchases: [{ ...next.purchases![0], total: 2 }] }));
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'supplier-test');
  const first = await repo.write(base, null); const second = await repo.write(next, first.revision);
  await assert.rejects(repo.write(next, first.revision), DemoConflictError);
  await assert.rejects(repo.write({ ...next, movements: next.movements.filter(m => m.reason !== 'purchase') }, second.revision));
  assert.equal((await repo.load())!.store.purchases![0].total, 200);
});
