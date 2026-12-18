import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { IDBFactory } from 'fake-indexeddb';
import { addProduct, addVariant, completeSale, createDemo, deleteUnusedProduct, updateProduct, updateVariant } from './domain.ts';
import { saveFavourites, validFavourites } from './quickSale.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

test('favourites survive backups in order without freezing stock or prices', async () => {
  let store = createDemo(); const [tee, tote] = store.products;
  store = saveFavourites(store, [tote.id, tee.id]);
  const restored = (await importDemoBackup(await exportDemoBackup(store))).store;
  assert.deepEqual(restored.favouriteProductIds, [tote.id, tee.id]);
  store = updateProduct(restored, tee.id, { name: tee.name, category: tee.category, price: 300000, cost: tee.cost });
  store = completeSale(store, [{ productId: tee.id, quantity: 1 }], 'Cash');
  assert.equal(store.sales[0].total, 300000); assert.equal(store.products.find(p => p.id === tee.id)!.stock, tee.stock - 1);
  assert.deepEqual(store.favouriteProductIds, [tote.id, tee.id]);
});
test('favourite variants retain regular stock and active checks, deletion cleans unused pins', async () => {
  let store = addProduct(createDemo(false), { name: 'Shirt', category: 'Clothing', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  const id = store.products[0].id; store = addVariant(store, id, { name: 'Blue S', price: 100, stock: 1, sku: '', barcode: '' });
  const v = store.products[0].variants![0]; store = saveFavourites(store, [id]);
  assert.throws(() => completeSale(store, [{ productId: id, quantity: 1 }], 'Cash'), /variation/);
  let disabled = updateVariant(store, id, v.id, { name: v.name, price: v.price, sku: v.sku, barcode: v.barcode, active: false });
  assert.throws(() => completeSale(disabled, [{ productId: id, variantId: v.id, quantity: 1 }], 'Cash'), /inactive/);
  assert.deepEqual(disabled.favouriteProductIds, [id]);
  store = completeSale(store, [{ productId: id, variantId: v.id, quantity: 1 }], 'Cash');
  assert.throws(() => completeSale(store, [{ productId: id, variantId: v.id, quantity: 1 }], 'Cash'), /availability|stock/i);
  let empty = addProduct(createDemo(false), { name: 'Unused', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package' });
  const unused = empty.products[0].id; empty = saveFavourites(empty, [unused]); empty = deleteUnusedProduct(empty, unused);
  assert.deepEqual(empty.favouriteProductIds, []); assert.equal(validFavourites(empty), true);
});
test('favourite validation rejects duplicates, unknown references and oversized data, including restored backups', async () => {
  const store = createDemo(); const id = store.products[0].id;
  for (const ids of [[id, id], ['unknown'], Array(51).fill(id)]) {
    assert.throws(() => saveFavourites(store, ids));
    const payload = JSON.parse(await exportDemoBackup(store)); payload.data.favouriteProductIds = ids;
    payload.checksum = createHash('sha256').update(JSON.stringify(payload.data)).digest('hex');
    await assert.rejects(importDemoBackup(JSON.stringify(payload)), /invalid|inconsistent/);
  }
  const legacy = (await importDemoBackup(await exportDemoBackup(store))).store; assert.equal(legacy.favouriteProductIds, undefined);
});
test('stale favourite edits cannot replace a newer change', async () => {
  const store = createDemo(); const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'quick-sale-stale');
  const first = await repo.write(store, null); await repo.write(saveFavourites(store, [store.products[0].id]), first.revision);
  await assert.rejects(repo.write(saveFavourites(store, [store.products[1].id]), first.revision), DemoConflictError);
});
