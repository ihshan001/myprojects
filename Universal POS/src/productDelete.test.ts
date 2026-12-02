import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProduct, addVariant, adjustStock, completeSale, createDemo, deleteUnusedProduct, holdSale } from './domain.ts';

test('deletes only unused zero-stock products without mutating original', () => {
  let store = addProduct(createDemo(false), { name: 'New', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package' });
  const id = store.products[0].id;
  assert.throws(() => deleteUnusedProduct(store, id, [{ productId: id, quantity: 1 }]), /basket/);
  const deleted = deleteUnusedProduct(store, id);
  assert.equal(deleted.products.length, 0); assert.equal(deleted.movements.length, 0);
  assert.equal(store.products.length, 1); assert.equal(store.movements.length, 1);
  store = adjustStock(store, id, undefined, 1, 'Count');
  assert.throws(() => deleteUnusedProduct(store, id), /zero stock/);
  const held = holdSale(store, [{ productId: id, quantity: 1 }], 'Held');
  const emptyHeld = adjustStock(held, id, undefined, -1, 'Count');
  assert.throws(() => deleteUnusedProduct(emptyHeld, id), /basket/);
  const sold = completeSale(store, [{ productId: id, quantity: 1 }], 'Cash');
  assert.throws(() => deleteUnusedProduct(sold, id), /history/);
  const zeroWithHistory = adjustStock(store, id, undefined, -1, 'Correction');
  assert.throws(() => deleteUnusedProduct(zeroWithHistory, id), /history/);
});
test('deletes an unused zero-stock variation product and its zero openings', () => {
  let store = addProduct(createDemo(false), { name: 'New', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const id = store.products[0].id;
  store = addVariant(store, id, { name: 'A', price: 100, stock: 0, sku: '', barcode: '' });
  assert.equal(deleteUnusedProduct(store, id).movements.length, 0);
  assert.equal(deleteUnusedProduct(store, id).products.length, 0);
});
