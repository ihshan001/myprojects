import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProduct, addVariant, createDemo, duplicateProduct, updateProduct } from './domain.ts';
import { deleteCategory, listCategories, saveCategory } from './categories.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';

test('category changes preserve product associations and round-trip old and new snapshots', async () => {
  let store = createDemo();
  assert.ok(listCategories(store).some(item => item.name === 'Clothing'));
  store = saveCategory(store, null, { name: 'Drinks', icon: 'coffee' });
  assert.throws(() => saveCategory(store, null, { name: 'drinks', icon: 'package' }), /already exists/);
  store = saveCategory(store, 'Clothing', { name: 'Shirts', icon: 'shirt' });
  assert.equal(store.products.find(p => p.name === 'Everyday cotton tee')?.category, 'Shirts');
  assert.throws(() => deleteCategory(store, 'Shirts'), /Move all products/);
  store = deleteCategory(store, 'Drinks');
  const backup = await importDemoBackup(await exportDemoBackup(store));
  assert.equal(backup.store.categories?.find(c => c.name === 'Shirts')?.icon, 'shirt');
  assert.equal(backup.store.products[0].category, 'Shirts');
  assert.throws(() => saveCategory(store, null, { name: 'All', icon: 'package' }), /reserved/);
});

test('duplicate clears stock and codes, preserves variation metadata and descriptions', async () => {
  let store = createDemo(false);
  store = addProduct(store, { name: 'Shirt', description: 'Fictional demo shirt', lowStockThreshold: 2, category: 'Shirts', price: 10000, cost: 5000, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  const id = store.products[0].id;
  store = addVariant(store, id, { name: 'Blue S', options: [{ name: 'Colour', value: 'Blue' }], price: 11000, stock: 3, sku: 'SKU-1', barcode: 'CODE-1', active: false });
  const originalMovements = store.movements.length;
  store = duplicateProduct(store, id);
  const copy = store.products[0];
  assert.equal(copy.name, 'Shirt (copy)'); assert.equal(copy.description, 'Fictional demo shirt');
  assert.equal(copy.stock, 0); assert.equal(copy.variants?.[0].stock, 0); assert.equal(copy.variants?.[0].barcode, '');
  assert.equal(copy.variants?.[0].active, false); assert.notEqual(copy.variants?.[0].id, store.products[1].variants?.[0].id);
  assert.equal(store.movements.length, originalMovements + 1);
  assert.equal((await importDemoBackup(await exportDemoBackup(store))).store.products[0].description, copy.description);
  assert.throws(() => updateProduct(store, copy.id, { name: copy.name, category: copy.category, price: copy.price, cost: copy.cost, description: '\u0001' }), /Invalid/);
});
