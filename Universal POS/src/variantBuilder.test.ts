import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProduct, createDemo } from './domain.ts';
import { addVariantCombinations, buildVariantNames } from './variantBuilder.ts';

test('combination builder creates separate zero-stock variants and movements atomically', () => {
  const store = addProduct(createDemo(false), { name: 'Shirt', category: 'Clothing', price: 350000, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const id = store.products[0].id;
  const axes = [{ name: 'Colour', values: ['Olive', 'Black'] }, { name: 'Size', values: ['S', 'M'] }];
  const result = addVariantCombinations(store, id, axes);
  assert.deepEqual(result.products[0].variants!.map(v => v.name), ['Colour: Olive / Size: S', 'Colour: Olive / Size: M', 'Colour: Black / Size: S', 'Colour: Black / Size: M']);
  assert.ok(result.products[0].variants!.every(v => v.stock === 0 && v.price === 350000));
  assert.equal(result.movements.length, 4);
  assert.equal(store.products[0].variants!.length, 0);
  assert.throws(() => addVariantCombinations(result, id, axes), /already exists/);
  assert.equal(result.products[0].variants!.length, 4);
});
test('combination validation rejects ambiguous, duplicate, empty and oversized axes', () => {
  for (const axes of [[], [{ name: '', values: ['S'] }], [{ name: 'Size', values: ['S', 's'] }], [{ name: 'Size', values: [''] }], [{ name: 'A/B', values: ['X'] }], [{ name: 'A', values: Array.from({length: 8}, (_, i) => `${i}`) }, { name: 'B', values: Array.from({length: 8}, (_, i) => `${i}`) }], [{ name: 'Size', values: ['S'] }, { name: 'size', values: ['M'] }]]) assert.throws(() => buildVariantNames(axes));
});

test('structured combination options survive backup and CSV, and legacy CSV remains readable', async () => {
  const { exportDemoBackup, importDemoBackup } = await import('./demoBackup.ts');
  const { exportProductCsv, parseProductCsv, appendImportedProducts } = await import('./productCsv.ts');
  let store = addProduct(createDemo(false), { name: 'Shirt', category: 'Clothing', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [], active: false });
  store = addVariantCombinations(store, store.products[0].id, [{ name: 'Colour', values: ['Olive'] }, { name: 'Size', values: ['M'] }]);
  assert.deepEqual(store.products[0].variants![0].options, [{ name: 'Colour', value: 'Olive' }, { name: 'Size', value: 'M' }]);
  const backup = await importDemoBackup(await exportDemoBackup(store));
  assert.deepEqual(backup.store.products[0].variants![0].options, store.products[0].variants![0].options);
  assert.equal(backup.store.products[0].active, false);
  const copy = appendImportedProducts(createDemo(false), parseProductCsv(exportProductCsv(store)));
  assert.deepEqual(copy.products[0].variants![0].options, store.products[0].variants![0].options);
  assert.equal(copy.products[0].active, false);
  const oldCsv = 'product_key,type,product_name,category,default_price_lkr,cost_lkr,variation_name,variation_price_lkr,stock,sku,barcode,details_json\np1,simple,Old,General,1.00,0.00,,,1,,,[]';
  assert.equal(parseProductCsv(oldCsv).products[0].name, 'Old');
});

test('renaming a generated variation clears its options instead of retaining misleading metadata', async () => {
  const { updateVariant } = await import('./domain.ts');
  let store = addProduct(createDemo(false), { name: 'Shirt', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const productId = store.products[0].id;
  store = addVariantCombinations(store, productId, [{ name: 'Size', values: ['M'] }]);
  const variant = store.products[0].variants![0];
  const priced = updateVariant(store, productId, variant.id, { name: variant.name, price: 200, sku: '', barcode: '' });
  assert.deepEqual(priced.products[0].variants![0].options, [{ name: 'Size', value: 'M' }]);
  const renamed = updateVariant(priced, productId, variant.id, { name: 'Custom', price: 200, sku: '', barcode: '' });
  assert.equal(renamed.products[0].variants![0].options, undefined);
});

test('editing variation type/value pairs persists explicit changes and validates them', async () => {
  const { updateVariant } = await import('./domain.ts');
  const { exportDemoBackup, importDemoBackup } = await import('./demoBackup.ts');
  let store = addProduct(createDemo(false), { name: 'Test', category: 'General', price: 1000, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const productId = store.products[0].id;
  store = addVariantCombinations(store, productId, [{ name: 'Colour', values: ['Blue'] }]);
  const variant = store.products[0].variants![0];
  store = updateVariant(store, productId, variant.id, { ...variant, name: 'Navy', options: [{ name: 'Colour', value: 'Navy' }] });
  assert.deepEqual(store.products[0].variants![0].options, [{ name: 'Colour', value: 'Navy' }]);
  const backup = await importDemoBackup(await exportDemoBackup(store));
  assert.deepEqual(backup.store.products[0].variants![0].options, [{ name: 'Colour', value: 'Navy' }]);
  assert.throws(() => updateVariant(store, productId, variant.id, { ...variant, name: 'Navy', options: [{ name: 'Size', value: '' }] }), /complete/);
  assert.throws(() => updateVariant(store, productId, variant.id, { ...variant, name: 'Navy', options: [{ name: 'Size', value: 'M' }, { name: 'size', value: 'L' }] }), /different/);
  store = updateVariant(store, productId, variant.id, { ...variant, name: 'Navy', options: [] });
  assert.equal(store.products[0].variants![0].options, undefined);
});

test('reusable variation types round-trip through backup and add only missing combinations', async () => {
  const { saveVariantAxes } = await import('./variantBuilder.ts');
  const { exportDemoBackup, importDemoBackup } = await import('./demoBackup.ts');
  let store = addProduct(createDemo(false), { name: 'Shirt', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const id = store.products[0].id;
  const axes = [{ name: ' Colour ', values: [' Blue ', ' Red '] }, { name: 'Size', values: ['S'] }];
  const saved = saveVariantAxes(store, id, axes);
  assert.equal(store.products[0].variantAxes, undefined);
  assert.deepEqual(saved.products[0].variantAxes, [{ name: 'Colour', values: ['Blue', 'Red'] }, { name: 'Size', values: ['S'] }]);
  assert.deepEqual((await importDemoBackup(await exportDemoBackup(saved))).store.products[0].variantAxes, saved.products[0].variantAxes);
  store = addVariantCombinations(saved, id, [{ name: 'Colour', values: ['Blue'] }, { name: 'Size', values: ['S'] }]);
  const first = store.products[0].variants![0];
  store = addVariantCombinations(store, id, axes, true);
  assert.equal(store.products[0].variants!.length, 2);
  assert.deepEqual(store.products[0].variants![0], first);
  assert.throws(() => addVariantCombinations(store, id, axes, true), /already exist/);
  assert.throws(() => saveVariantAxes(store, id, [{ name: 'Size', values: ['A', 'a'] }]), /different/);
  assert.throws(() => saveVariantAxes(store, id, [{ name: 'Size', values: ['A,B'] }]), /commas/);
  const cleared = saveVariantAxes(store, id, []);
  assert.equal(cleared.products[0].variantAxes, undefined);
  assert.equal(cleared.products[0].variants!.length, 2);
  await assert.rejects(exportDemoBackup({ ...store, products: [{ ...store.products[0], variantAxes: [{ name: 'Size', values: ['A', 'a'] }] }] }));
});

test('missing-combination generation rejects name and options that point to different variations', async () => {
  const { addVariant } = await import('./domain.ts');
  let store = addProduct(createDemo(false), { name: 'Shirt', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const id = store.products[0].id;
  store = addVariant(store, id, { name: 'Colour: Blue', price: 100, stock: 0, sku: '', barcode: '', options: [{ name: 'Colour', value: 'Red' }] });
  store = addVariant(store, id, { name: 'Different name', price: 100, stock: 0, sku: '', barcode: '', options: [{ name: 'Colour', value: 'Blue' }] });
  assert.throws(() => addVariantCombinations(store, id, [{ name: 'Colour', values: ['Blue', 'Green'] }], true), /conflicts/);
  assert.equal(store.products[0].variants!.length, 2);
});

test('blueprint clothing scenario: 3 colours by 5 sizes and a split sale of two sizes', async () => {
  const { adjustStock, completeSale, partialRefundSale } = await import('./domain.ts');
  const { exportDemoBackup, importDemoBackup } = await import('./demoBackup.ts');
  let store = addProduct(createDemo(false), { name: 'Scenario shirt', category: 'Clothing', price: 350000, cost: 200000, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  const productId = store.products[0].id;
  store = addVariantCombinations(store, productId, [{ name: 'Colour', values: ['Olive', 'Black', 'Navy'] }, { name: 'Size', values: ['S', 'M', 'L', 'XL', 'XXL'] }]);
  assert.equal(store.products[0].variants!.length, 15);
  const small = store.products[0].variants!.find(v => v.name === 'Colour: Olive / Size: S')!;
  const medium = store.products[0].variants!.find(v => v.name === 'Colour: Olive / Size: M')!;
  store = adjustStock(store, productId, small.id, 3, 'Opening adjustment');
  store = adjustStock(store, productId, medium.id, 4, 'Opening adjustment');
  store = completeSale(store, [{ productId, variantId: small.id, quantity: 1 }, { productId, variantId: medium.id, quantity: 1 }], [{ method: 'Cash', amount: 350000 }, { method: 'Card', amount: 350000 }]);
  assert.equal(store.products[0].variants!.find(v => v.id === small.id)!.stock, 2);
  assert.equal(store.products[0].variants!.find(v => v.id === medium.id)!.stock, 3);
  assert.equal(store.products[0].stock, 5);
  store = partialRefundSale(store, store.sales[0].id, [{ saleItemIndex: 1, quantity: 1, restock: true }], 'Returned size');
  assert.equal(store.products[0].variants!.find(v => v.id === medium.id)!.stock, 4);
  assert.equal(store.products[0].stock, 6);
  assert.equal(store.sales[0].payments!.length, 2);
  assert.deepEqual((await importDemoBackup(await exportDemoBackup(store))).store, JSON.parse(JSON.stringify(store)));
});
