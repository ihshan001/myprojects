import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProduct, addVariant, countStock, createDemo, updateProduct } from './domain.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';

test('per-product low-stock threshold and stock count adjustment survive backup', async () => {
  let store = addProduct(createDemo(false), { name: 'Count demo', category: 'General', price: 1000, cost: 0, stock: 5, color: 'peach', icon: 'package' });
  const product = store.products[0];
  store = updateProduct(store, product.id, { name: product.name, category: product.category, price: product.price, cost: product.cost, lowStockThreshold: 2 });
  store = countStock(store, product.id, undefined, 3, 'Shelf count');
  assert.equal(store.products[0].stock, 3); assert.equal(store.movements.at(-1)!.quantity, -2); assert.equal(store.movements.at(-1)!.note, 'Stock count: Shelf count');
  assert.throws(() => countStock(store, product.id, undefined, 3, 'Same'), /matches/);
  for (const bad of [-1, 1.5, NaN]) assert.throws(() => countStock(store, product.id, undefined, bad, 'Bad'));
  assert.throws(() => updateProduct(store, product.id, { name: product.name, category: product.category, price: product.price, cost: product.cost, lowStockThreshold: -1 }));
  const restored = (await importDemoBackup(await exportDemoBackup(store))).store;
  assert.equal(restored.products[0].lowStockThreshold, 2); assert.equal(restored.products[0].stock, 3);
});
test('count adjusts the selected variant and parent only', async () => {
  let store = addProduct(createDemo(false), { name: 'Variant count', category: 'General', price: 1000, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const id = store.products[0].id;
  store = addVariant(store, id, { name: 'Blue', price: 1000, stock: 5, sku: '', barcode: 'BLUE' });
  store = addVariant(store, id, { name: 'Red', price: 1000, stock: 4, sku: '', barcode: 'RED' });
  store = countStock(store, id, store.products[0].variants![1].id, 2, 'Count');
  assert.deepEqual(store.products[0].variants!.map(v => v.stock), [5, 2]); assert.equal(store.products[0].stock, 7);
  assert.equal((await importDemoBackup(await exportDemoBackup(store))).store.products[0].stock, 7);
});
