import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProduct, addVariant, adjustStock, createDemo, deleteUnusedProduct } from './domain.ts';
import { recordStockCount, validStockCounts } from './stockCounts.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';
import { IDBFactory } from 'fake-indexeddb';
import { createHash } from 'node:crypto';

function fixture() {
  let store = addProduct(createDemo(false), { name: 'Rice', category: 'General', price: 100, cost: 0, stock: 5, color: 'peach', icon: 'package' });
  const simple = store.products[0].id;
  store = addProduct(store, { name: 'Shirt', category: 'Clothing', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  const product = store.products[0].id;
  store = addVariant(store, product, { name: 'Blue', price: 100, stock: 4, sku: '', barcode: '' });
  store = addVariant(store, product, { name: 'Red', price: 100, stock: 3, sku: '', barcode: '' });
  return { store, simple, product, blue: store.products[0].variants![0].id, red: store.products[0].variants![1].id };
}
test('mixed counts reconcile atomically, retain matching lines, and round-trip backup', async () => {
  const f = fixture();
  const next = recordStockCount(f.store, [{ productId: f.simple, expected: 5, counted: 2 }, { productId: f.product, variantId: f.blue, expected: 4, counted: 6 }, { productId: f.product, variantId: f.red, expected: 3, counted: 3 }], 'Shelf check', new Date('2026-12-01T10:00:00Z'));
  assert.equal(f.store.stockCounts, undefined); assert.equal(next.products.find(p => p.id === f.simple)!.stock, 2);
  assert.deepEqual(next.products.find(p => p.id === f.product)!.variants!.map(v => v.stock), [6, 3]); assert.equal(next.products.find(p => p.id === f.product)!.stock, 9);
  assert.equal(next.stockCounts![0].items.length, 3); assert.equal(next.stockCounts![0].items[2].movementId, undefined); assert.equal(next.movements.filter(m => m.reason === 'stock_count').length, 2);
  assert.equal(validStockCounts(next), true); assert.deepEqual((await importDemoBackup(await exportDemoBackup(next))).store.stockCounts, next.stockCounts);
});
test('invalid, duplicate and stale lines fail without modifying the source', () => {
  const f = fixture(); const before = structuredClone(f.store);
  const good = { productId: f.simple, expected: 5, counted: 1 };
  for (const lines of [[good, good], [good, { productId: f.product, variantId: f.blue, expected: 4, counted: -1 }], [good, { productId: f.product, variantId: f.blue, expected: 3, counted: 2 }], [{ ...good, counted: 1.5 }]]) assert.throws(() => recordStockCount(f.store, lines, 'Count'));
  assert.throws(() => recordStockCount(f.store, [good], '   ')); assert.deepEqual(f.store, before);
  const changed = adjustStock(f.store, f.simple, undefined, -1, 'Other'); assert.throws(() => recordStockCount(changed, [good], 'Count'), /changed/);
});
test('count links reject corruption, orphans and duplicate references, including through backup import', async () => {
  const f = fixture(); const original = recordStockCount(f.store, [{ productId: f.simple, expected: 5, counted: 2 }, { productId: f.product, variantId: f.blue, expected: 4, counted: 6 }], 'Count');
  const variants = [
    (s: typeof original) => { s.stockCounts![0].items[0].counted = 1; },
    (s: typeof original) => { s.stockCounts![0].items[1].movementId = s.stockCounts![0].items[0].movementId; },
    (s: typeof original) => { s.stockCounts = []; },
    (s: typeof original) => { s.movements.find(m => m.reason === 'stock_count')!.stockCountId = 'missing'; },
    (s: typeof original) => { s.movements.find(m => m.reason === 'stock_count')!.purchaseId = 'unrelated'; },
    (s: typeof original) => { s.stockCounts![0].items.push({ ...s.stockCounts![0].items[0] }); },
  ];
  for (const corrupt of variants) {
    const broken = structuredClone(original); corrupt(broken); assert.equal(validStockCounts(broken), false); await assert.rejects(exportDemoBackup(broken));
    const payload = JSON.parse(await exportDemoBackup(original)); payload.data = broken;
    payload.checksum = createHash('sha256').update(JSON.stringify(payload.data)).digest('hex');
    await assert.rejects(importDemoBackup(JSON.stringify(payload)), /invalid|inconsistent/);
  }
});
test('zero-difference counts protect zero-stock products and stale repository writes conflict', async () => {
  const store = addProduct(createDemo(false), { name: 'Empty', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package' }); const id = store.products[0].id;
  const counted = recordStockCount(store, [{ productId: id, expected: 0, counted: 0 }], 'Verified');
  assert.throws(() => deleteUnusedProduct(counted, id), /stock-count history/);
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'stock-count-conflict');
  const first = await repo.write(store, null); await repo.write(counted, first.revision);
  await assert.rejects(repo.write(counted, first.revision), DemoConflictError);
});
