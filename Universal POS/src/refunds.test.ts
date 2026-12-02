import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemo, addProduct, addVariant, completeSale, refundSale, updateProduct } from './domain.ts';
import { importDemoBackup, exportDemoBackup } from './demoBackup.ts';

test('whole sale refund preserves original and atomically restores simple and variant stock', async () => {
  let store = createDemo(); const simple = store.products[0];
  store = addProduct(store, { name: 'Shirt', category: 'Clothing', price: 1000, cost: 500, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  const product = store.products[0];
  store = addVariant(store, product.id, { name: 'Small', price: 1000, stock: 4, sku: '', barcode: '' });
  const variant = store.products[0].variants![0];
  store = completeSale(store, [{ productId: simple.id, quantity: 2, discountPerItem: 10 }, { productId: product.id, variantId: variant.id, quantity: 3 }], 'Cash', new Date('2026-01-01T00:00:00Z'), 20);
  const sale = store.sales[0]; const sold = store;
  store = updateProduct(store, product.id, { name: 'Renamed', category: 'Clothing', price: 2000, cost: 500, active: false });
  const returned = refundSale(store, sale.id, '  Returned  ', new Date('2026-01-03T00:00:00Z'));
  assert.equal(returned.refunds![0].amount, sale.total);
  assert.equal(returned.refunds![0].note, 'Returned');
  assert.equal(returned.products.find(p => p.id === simple.id)!.stock, simple.stock);
  assert.equal(returned.products.find(p => p.id === product.id)!.stock, 4);
  assert.equal(returned.products.find(p => p.id === product.id)!.variants![0].stock, 4);
  assert.deepEqual(returned.sales[0], sold.sales[0]);
  assert.equal(returned.movements.filter(m => m.reason === 'return').length, 2);
  assert.throws(() => refundSale(returned, sale.id, 'again'), /already/);
  assert.deepEqual((await importDemoBackup(await exportDemoBackup(returned))).store.refunds, returned.refunds);
  const broken = { ...returned, movements: returned.movements.filter(m => m.reason !== 'return') };
  await assert.rejects(exportDemoBackup(broken));
  await assert.rejects(exportDemoBackup({ ...returned, refunds: [{ ...returned.refunds![0], amount: sale.total + 1 }] }));
});

test('refund validation does not modify the original when product missing, stock overflows or reason invalid', () => {
  let store = createDemo(); const p = store.products[0];
  store = completeSale(store, [{ productId: p.id, quantity: 1 }], 'Cash');
  const saleId = store.sales[0].id;
  assert.throws(() => refundSale(store, saleId, ' '), /reason/);
  assert.throws(() => refundSale({ ...store, products: [] }, saleId, 'Return'), /found/);
  const overflow = { ...store, products: store.products.map(item => item.id === p.id ? { ...item, stock: Number.MAX_SAFE_INTEGER } : item) };
  assert.throws(() => refundSale(overflow, saleId, 'Return'), /stock/);
  assert.equal(store.refunds, undefined);
  assert.equal(store.products[0].stock, p.stock - 1);
});

test('stale refund cannot overwrite a newer revision', async () => {
  const { IDBFactory } = await import('fake-indexeddb');
  const { createDemoRepository, DemoConflictError } = await import('./demoRepository.ts');
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'refund-test');
  const demo = createDemo(); const sale = completeSale(demo, [{ productId: demo.products[0].id, quantity: 1 }], 'Cash');
  const record = await repo.write(sale, null);
  const pending = refundSale(record.store, record.store.sales[0].id, 'Return');
  await repo.write({ ...record.store, shopName: 'Changed' }, record.revision);
  await assert.rejects(repo.write(pending, record.revision), DemoConflictError);
  const saved = await repo.load();
  assert.equal(saved!.store.refunds, undefined);
  assert.equal(saved!.store.products[0].stock, demo.products[0].stock - 1);
});
