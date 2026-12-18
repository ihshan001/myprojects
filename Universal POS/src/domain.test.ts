import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProduct, completeSale, createDemo } from './domain.ts';

test('sale changes stock and records matching movement without mutating original', () => {
  const store = createDemo(); const product = store.products[0];
  const next = completeSale(store, [{ productId: product.id, quantity: 2 }], 'Cash');
  assert.equal(next.sales[0].total, product.price * 2);
  assert.equal(next.products[0].stock, product.stock - 2);
  assert.equal(store.products[0].stock, product.stock);
  assert.equal(next.movements.at(-1)?.quantity, -2);
  assert.equal(next.movements.at(-1)?.saleId, next.sales[0].id);
});
test('rejects invalid sale quantities and missing items', () => {
  const store = createDemo(); const p = store.products[0];
  for (const quantity of [0, -1, 1.5, p.stock + 1]) assert.throws(() => completeSale(store, [{ productId: p.id, quantity }], 'Cash'));
  assert.throws(() => completeSale(store, [], 'Cash'));
  assert.throws(() => completeSale(store, [{ productId: 'missing', quantity: 1 }], 'Cash'));
});
test('product creation records opening stock and validates data', () => {
  const store = createDemo(); const p = { name: 'Pen', category: 'Stationery', price: 10000, cost: 5000, stock: 3, color: 'sage', icon: 'book' };
  const next = addProduct(store, p);
  assert.equal(next.movements.at(-1)?.productId, next.products[0].id);
  assert.throws(() => addProduct(store, { ...p, stock: -1 }));
});

test('variations have individual prices and stocks and sale movements', async () => {
  const { addVariant } = await import('./domain.ts');
  const initial = createDemo();
  let store = addProduct(initial, { name: 'Shirt', category: 'Clothing', price: 350000, cost: 200000, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  const productId = store.products[0].id;
  store = addVariant(store, productId, { name: 'Olive / M', price: 350000, stock: 10, sku: 'OM', barcode: '' });
  store = addVariant(store, productId, { name: 'Black / L', price: 370000, stock: 4, sku: 'BL', barcode: '' });
  const [olive, black] = store.products[0].variants!;
  const result = completeSale(store, [{ productId, variantId: olive.id, quantity: 2 }, { productId, variantId: black.id, quantity: 1 }], 'Cash');
  assert.equal(result.sales[0].total, 1070000);
  assert.equal(result.products[0].stock, 11);
  assert.deepEqual(result.products[0].variants!.map(v => v.stock), [8, 3]);
  assert.equal(result.movements.at(-2)?.variantId, olive.id);
  assert.equal(result.movements.at(-1)?.variantId, black.id);
  assert.throws(() => completeSale(store, [{ productId, quantity: 1 }], 'Cash'));
  assert.throws(() => completeSale(store, [{ productId, variantId: olive.id, quantity: 1 }, { productId, variantId: olive.id, quantity: 1 }], 'Cash'));
  assert.throws(() => addVariant(store, productId, { name: ' OLIVE / M ', price: 10, stock: 1, sku: '', barcode: '' }));
});

test('stock adjustments require a reason, preserve audit trail, and cannot go negative', async () => {
  const { adjustStock, addVariant } = await import('./domain.ts');
  let store = createDemo();
  const simple = store.products[0];
  assert.throws(() => adjustStock(store, simple.id, undefined, -simple.stock - 1, 'damaged'));
  assert.throws(() => adjustStock(store, simple.id, undefined, 1, '  '));
  assert.throws(() => adjustStock(store, simple.id, undefined, 0, 'count'));
  const updated = adjustStock(store, simple.id, undefined, -2, 'Damaged');
  assert.equal(updated.products[0].stock, simple.stock - 2);
  assert.equal(updated.movements.at(-1)?.note, 'Damaged');
  assert.equal(updated.movements.at(-1)?.quantity, -2);
  assert.equal(store.products[0].stock, simple.stock);
  store = addProduct(store, { name: 'Variant item', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const p = store.products[0];
  store = addVariant(store, p.id, { name: 'Small', price: 100, stock: 5, sku: '', barcode: '' });
  const v = store.products[0].variants![0];
  const adjusted = adjustStock(store, p.id, v.id, 3, 'Delivery');
  assert.equal(adjusted.products[0].stock, 8);
  assert.equal(adjusted.products[0].variants![0].stock, 8);
  assert.equal(adjusted.movements.at(-1)?.variantName, 'Small');
});

test('editing products and variants keeps historic sale snapshots intact', async () => {
  const { addVariant, updateProduct, updateVariant } = await import('./domain.ts');
  let store = createDemo();
  store = addProduct(store, { name: 'Shirt', category: 'Clothing', price: 100, cost: 50, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  const p = store.products[0];
  store = addVariant(store, p.id, { name: 'Small', price: 150, stock: 2, sku: '', barcode: '' });
  const v = store.products[0].variants![0];
  store = completeSale(store, [{ productId: p.id, variantId: v.id, quantity: 1 }], 'Card');
  store = updateProduct(store, p.id, { name: 'New name', category: 'Clothing', price: 200, cost: 50 });
  store = updateVariant(store, p.id, v.id, { name: 'Large', price: 300, sku: 'L', barcode: '123' });
  assert.equal(store.sales[0].items[0].name, 'Shirt · Small');
  assert.equal(store.sales[0].items[0].price, 150);
  assert.equal(store.products[0].variants![0].price, 300);
  assert.equal(store.products[0].variants![0].stock, 1);
});

test('split payment records net cash, change and discount snapshots', async () => {
  const { calculateCart } = await import('./domain.ts');
  const store = createDemo(); const p = store.products[0];
  const cart = [{ productId: p.id, quantity: 2, discountPerItem: 10000 }];
  const result = calculateCart(store, cart, 30000);
  assert.equal(result.subtotal, 500000);
  assert.equal(result.itemDiscount, 20000);
  assert.equal(result.total, 450000);
  const next = completeSale(store, cart, [{ method: 'Cash', amount: 300000 }, { method: 'Card', amount: 200000 }], new Date(), 30000);
  const sale = next.sales[0];
  assert.equal(sale.payment, 'Split');
  assert.equal(sale.change, 50000);
  assert.deepEqual(sale.payments, [{ method: 'Cash', amount: 250000, tendered: 300000 }, { method: 'Card', amount: 200000 }]);
  assert.equal(sale.items[0].discountPerItem, 10000);
  assert.equal(sale.billDiscount, 30000);
  assert.equal(next.products[0].stock, p.stock - 2);
});

test('invalid discounts and payments cannot create a sale', () => {
  const store = createDemo(); const p = store.products[0]; const cart = [{ productId: p.id, quantity: 1 }];
  assert.throws(() => completeSale(store, [{ ...cart[0], discountPerItem: p.price + 1 }], 'Cash'));
  assert.throws(() => completeSale(store, cart, 'Cash', new Date(), p.price + 1));
  assert.throws(() => completeSale(store, cart, [{ method: 'Cash', amount: p.price - 1 }]));
  assert.throws(() => completeSale(store, cart, [{ method: 'Card', amount: p.price + 1 }]));
  assert.throws(() => completeSale(store, cart, [{ method: 'Cash', amount: 100 }, { method: 'Cash', amount: p.price }]));
  assert.throws(() => completeSale(store, cart, [{ method: 'Cash', amount: NaN }]));
  assert.equal(store.sales.length, 0);
  assert.equal(store.products[0].stock, p.stock);
  const free = completeSale(store, cart, [], new Date(), p.price);
  assert.equal(free.sales[0].total, 0);
  assert.equal(free.sales[0].payment, 'No payment');
});

test('money parsing uses integer cents and rejects invalid or unsafe input', async () => {
  const { parseMoneyInput } = await import('./domain.ts');
  assert.equal(parseMoneyInput('12.3'), 1230);
  assert.equal(parseMoneyInput('0.01'), 1);
  for (const value of ['', '-1', '2.123', '1e3', '90071992547410']) assert.ok(Number.isNaN(parseMoneyInput(value)));
});

test('empty demo starts with no sample products, sales, or stock movements', () => {
  const store = createDemo(false);
  assert.deepEqual(store.products, []);
  assert.deepEqual(store.sales, []);
  assert.deepEqual(store.movements, []);
  assert.equal(createDemo().products.length, 6);
});

test('optional product details are normalized, saved and edited without affecting stock', async () => {
  const { updateProduct } = await import('./domain.ts');
  let store = createDemo();
  store = addProduct(store, { name: 'Oil', category: 'Food', price: 100, cost: 50, stock: 5, color: 'peach', icon: 'package', attributes: [{ name: ' Brand ', value: ' Example ' }, { name: 'Unit', value: '' }] });
  const p = store.products[0];
  assert.deepEqual(p.attributes, [{ name: 'Brand', value: 'Example' }]);
  const next = updateProduct(store, p.id, { name: p.name, category: p.category, price: p.price, cost: p.cost, attributes: [{ name: 'Material', value: 'Glass' }] });
  assert.deepEqual(next.products[0].attributes, [{ name: 'Material', value: 'Glass' }]);
  assert.equal(next.products[0].stock, 5);
  assert.equal(next.movements.length, store.movements.length);
  assert.throws(() => updateProduct(store, p.id, { name: p.name, category: p.category, price: p.price, cost: p.cost, attributes: [{ name: 'Brand', value: 'A' }, { name: 'brand', value: 'B' }] }));
  assert.throws(() => updateProduct(store, p.id, { name: p.name, category: p.category, price: p.price, cost: p.cost, attributes: [{ name: '', value: 'Something' }] }));
});

test('business suggestions match selected category without changing inventory rules', async () => {
  const { suggestedFields } = await import('./businessProfiles.ts');
  assert.ok(suggestedFields('Clothing & fashion').includes('Material'));
  assert.ok(suggestedFields('Mobile phones & accessories').includes('Storage'));
  assert.deepEqual(suggestedFields('Other'), ['Brand']);
});

test('barcode lookup distinguishes simple items and variants, rejects duplicates and preserves leading zeroes', async () => {
  const { lookupBarcode, addVariant, updateVariant, updateProduct } = await import('./domain.ts');
  let store = addProduct(createDemo(false), { name: 'Pen', category: 'General', price: 100, cost: 0, stock: 2, color: 'peach', icon: 'package', sku: ' PEN ', barcode: ' 00123 ' });
  const simple = store.products[0];
  assert.equal(simple.barcode, '00123');
  assert.equal(simple.sku, 'PEN');
  assert.equal(lookupBarcode(store, ' 00123 ')[0].product.id, simple.id);
  assert.deepEqual(lookupBarcode(store, '123'), []);
  assert.deepEqual(lookupBarcode(store, ''), []);
  assert.throws(() => addProduct(store, { name: 'Duplicate', category: 'General', price: 1, cost: 0, stock: 0, color: 'peach', icon: 'package', barcode: '00123' }), /already used/);
  store = addProduct(store, { name: 'Shirt', category: 'General', price: 100, cost: 0, stock: 0, color: 'peach', icon: 'package', variants: [] });
  const shirt = store.products[0];
  assert.throws(() => addVariant(store, shirt.id, { name: 'S', price: 100, stock: 1, sku: '', barcode: '00123' }), /already used/);
  store = addVariant(store, shirt.id, { name: 'S', price: 100, stock: 1, sku: '', barcode: '0009' });
  const variation = store.products[0].variants![0];
  assert.equal(lookupBarcode(store, '0009')[0].variant?.id, variation.id);
  assert.throws(() => updateProduct(store, simple.id, { name: 'Pen', category: 'General', price: 100, cost: 0, barcode: '0009' }), /already used/);
  assert.throws(() => updateVariant(store, shirt.id, variation.id, { name: 'S', price: 100, sku: '', barcode: '00123' }), /already used/);
  store = updateProduct(store, simple.id, { name: 'Pen', category: 'General', price: 100, cost: 0, sku: 'PEN', barcode: '0045' });
  assert.equal(lookupBarcode(store, '0045').length, 1);
  assert.equal(lookupBarcode(store, '00123').length, 0);
  assert.throws(() => lookupBarcode(store, 'x'.repeat(81)), /too long/);
  // Old backups may contain duplicate variant barcodes; lookup must expose ambiguity.
  const legacy = { ...store, products: [...store.products, { ...store.products[1], id: 'old-duplicate', barcode: '0009' }] };
  assert.equal(lookupBarcode(legacy, '0009').length, 2);
});

test('inactive products cannot be sold even from an existing cart; historic records and stock remain', async () => {
  const { updateProduct } = await import('./domain.ts');
  const initial = createDemo(); const p = initial.products[0];
  const sold = completeSale(initial, [{ productId: p.id, quantity: 1 }], 'Cash');
  const inactive = updateProduct(sold, p.id, { name: p.name, category: p.category, price: p.price, cost: p.cost, active: false });
  assert.throws(() => completeSale(inactive, [{ productId: p.id, quantity: 1 }], 'Cash'), /inactive/);
  assert.equal(inactive.sales.length, 1); assert.equal(inactive.products[0].stock, p.stock - 1);
  const active = updateProduct(inactive, p.id, { name: p.name, category: p.category, price: p.price, cost: p.cost, active: true });
  assert.equal(completeSale(active, [{ productId: p.id, quantity: 1 }], 'Cash').sales.length, 2);
});

test('blueprint stock movement example balances opening, sale, return and damaged adjustment', async () => {
  const { addVariant, adjustStock, partialRefundSale } = await import('./domain.ts');
  let store = addProduct(createDemo(false), { name: 'Shirt', category: 'Clothing', price: 350000, cost: 200000, stock: 0, color: 'peach', icon: 'shirt', variants: [] });
  const productId = store.products[0].id;
  store = addVariant(store, productId, { name: 'Olive M', price: 350000, stock: 10, sku: '', barcode: '' });
  const variantId = store.products[0].variants![0].id;
  store = completeSale(store, [{ productId, variantId, quantity: 2 }], 'Cash');
  store = partialRefundSale(store, store.sales[0].id, [{ saleItemIndex: 0, quantity: 1, restock: true }], 'Returned');
  store = adjustStock(store, productId, variantId, -1, 'Damaged');
  assert.equal(store.products[0].stock, 8);
  assert.equal(store.products[0].variants![0].stock, 8);
  assert.deepEqual(store.movements.map(m => [m.reason, m.quantity]), [['opening', 10], ['sale', -2], ['return', 1], ['adjustment', -1]]);
});
