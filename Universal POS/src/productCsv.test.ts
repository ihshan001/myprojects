import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addProduct, addVariant, createDemo } from './domain.ts';
import { appendImportedProducts, exportProductCsv, parseProductCsv, MAX_PRODUCT_CSV_BYTES } from './productCsv.ts';

const template = readFileSync('public/product-template.csv', 'utf8');
test('template imports simple and variant products with opening movements, without touching the source', () => {
  const initial = createDemo(false);
  const parsed = parseProductCsv(template);
  const result = appendImportedProducts(initial, parsed);
  assert.equal(initial.products.length, 0);
  assert.equal(result.products.length, 2);
  const shirt = result.products.find(p => p.name === 'Sample shirt')!;
  assert.equal(shirt.stock, 7);
  assert.equal(result.products.find(p => p.name === 'Sample notebook')?.barcode, '0012345678901');
  assert.equal(shirt.variants?.[0].barcode, '0123456789012');
  assert.deepEqual(result.movements.filter(m => m.productId === shirt.id).map(m => m.quantity), [3, 4]);
  assert.equal(result.sales.length, 0);
});
test('CSV round-trips quoted and multilingual details and empty variation products', () => {
  let store = addProduct(createDemo(false), { name: 'තේ, "special"', category: 'Drinks', price: 12345, cost: 67, stock: 2, color: 'blue', icon: 'package', attributes: [{name: 'Brand', value: 'Ceylon'}] });
  store = addProduct(store, { name: 'T-shirt', category: 'Clothing', price: 20000, cost: 10000, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const shirtId = store.products[0].id;
  store = addVariant(store, shirtId, { name: 'XL / Blue', price: 30000, stock: 4, sku: '0001', barcode: '0000123' });
  store = addProduct(store, { name: 'Empty variations', category: 'General', price: 500, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const imported = appendImportedProducts(createDemo(false), parseProductCsv(exportProductCsv(store)));
  const original = store.products.map(({id: _id, color: _color, icon: _icon, variants, ...p}) => ({...p, attributes: p.attributes ?? [], variants: variants?.map(({id: _variantId, ...v}) => v)}));
  const copied = imported.products.map(({id: _id, color: _color, icon: _icon, variants, ...p}) => ({...p, attributes: p.attributes ?? [], variants: variants?.map(({id: _variantId, ...v}) => v)}));
  assert.deepEqual(copied.reverse(), original);
});
test('rejects invalid CSV, formula injection, duplicated names and inconsistent variation groups', () => {
  for (const input of [template.replace('product_key', 'wrong'), template.replace('Sample notebook', '=HYPERLINK("bad")'), template.replace('500.00', '-1.00'), template.replace(',10,NOTE-01,', ',1.5,NOTE-01,'), template.replace('Blue / Medium', 'Blue / Small'), template.replace('1500.00,Blue / Medium', '1400.00,Blue / Medium'), template + template.split('\n')[1] + '\n', 'x'.repeat(MAX_PRODUCT_CSV_BYTES + 1), template + '"broken']) {
    assert.throws(() => parseProductCsv(input));
  }
  const parsed = parseProductCsv(template);
  const store = appendImportedProducts(createDemo(false), parsed);
  assert.throws(() => appendImportedProducts(store, parsed), /already exists/);
  assert.equal(store.products.length, 2);
  const dangerous = addProduct(createDemo(false), { name: '=1+1', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package' });
  assert.throws(() => exportProductCsv(dangerous), /formula/);
});

test('CSV round-trips simple codes and refuses duplicate barcode imports atomically', () => {
  const imported = appendImportedProducts(createDemo(false), parseProductCsv(template));
  const csv = exportProductCsv(imported);
  const roundTrip = appendImportedProducts(createDemo(false), parseProductCsv(csv));
  assert.equal(roundTrip.products.find(p => p.name === 'Sample notebook')?.barcode, '0012345678901');
  assert.equal(roundTrip.products.find(p => p.name === 'Sample notebook')?.sku, 'NOTE-01');
  assert.throws(() => parseProductCsv(template.replace('0123456789013', '0012345678901')), /duplicate barcode/i);
  const conflict = addProduct(createDemo(false), { name: 'Existing', category: 'General', price: 100, cost: 0, stock: 1, color: 'peach', icon: 'package', barcode: '0123456789013' });
  assert.throws(() => appendImportedProducts(conflict, parseProductCsv(template)), /already used/);
  assert.equal(conflict.products.length, 1);
  assert.equal(conflict.movements.length, 1);
});
