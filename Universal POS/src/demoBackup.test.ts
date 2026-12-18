import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemo, completeSale, type Store } from './domain.ts';
import { exportDemoBackup, importDemoBackup, MAX_BACKUP_BYTES } from './demoBackup.ts';

const digest = async (data: unknown) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)))), b => b.toString(16).padStart(2, '0')).join('');
test('backup round-trips products, sales, movements and split payments', async () => {
  let store: Store = { ...createDemo(), language: 'ta' };  const item = store.products[0];
  store = completeSale(store, [{ productId: item.id, quantity: 1 }], [{ method: 'Cash', amount: 150000 }, { method: 'Card', amount: 150000 }]);
  const json = await exportDemoBackup(store, new Date('2026-01-01T00:00:00Z'));
  const result = await importDemoBackup(json);
  assert.equal(result.createdAt, '2026-01-01T00:00:00.000Z');
  assert.deepEqual(result.store, JSON.parse(JSON.stringify(store)));
});
test('altered, invalid or unsupported backups are rejected', async () => {
  const json = await exportDemoBackup(createDemo());
  const parsed = JSON.parse(json);
  parsed.data.products[0].stock = 999;
  await assert.rejects(importDemoBackup(JSON.stringify(parsed)), /checksum/);
  await assert.rejects(importDemoBackup('{'), /valid backup/);
  parsed.version = 2;
  await assert.rejects(importDemoBackup(JSON.stringify(parsed)), /format or version/);
  await assert.rejects(importDemoBackup('x'.repeat(MAX_BACKUP_BYTES + 1)), /too large/);
});
test('valid checksum cannot make structurally invalid data restorable', async () => {
  const parsed = JSON.parse(await exportDemoBackup(createDemo()));
  parsed.data.products[0].stock = -1;
  parsed.checksum = await digest(parsed.data);
  await assert.rejects(importDemoBackup(JSON.stringify(parsed)), /invalid or inconsistent/);
});
test('backup import rejects incorrect financial totals even with a matching checksum', async () => {
  let store = createDemo(); store = completeSale(store, [{ productId: store.products[0].id, quantity: 1 }], 'Cash');
  const parsed = JSON.parse(await exportDemoBackup(store));
  parsed.data.sales[0].total = 1;
  parsed.checksum = await digest(parsed.data);
  await assert.rejects(importDemoBackup(JSON.stringify(parsed)), /invalid or inconsistent/);
});

test('backup preserves simple product SKU and barcode', async () => {
  const { addProduct, createDemo } = await import('./domain.ts');
  const store = addProduct(createDemo(false), { name: 'Pen', category: 'General', price: 100, cost: 0, stock: 1, color: 'peach', icon: 'package', sku: 'PEN', barcode: '00123' });
  const { store: restored } = await importDemoBackup(await exportDemoBackup(store));
  assert.equal(restored.products[0].barcode, '00123');
  assert.equal(restored.products[0].sku, 'PEN');
});

test('backup preserves validated images and inactive status; rejects unsafe image data', async () => {
  const { addProduct, createDemo, updateProduct } = await import('./domain.ts');
  let store = addProduct(createDemo(false), { name: 'Pen', category: 'General', price: 100, cost: 0, stock: 1, color: 'peach', icon: 'package', image: 'data:image/png;base64,aGVsbG8=', active: false });
  const restored = await importDemoBackup(await exportDemoBackup(store));
  assert.equal(restored.store.products[0].image, 'data:image/png;base64,aGVsbG8=');
  assert.equal(restored.store.products[0].active, false);
  const p = store.products[0];
  assert.throws(() => updateProduct(store, p.id, { name: p.name, category: p.category, price: p.price, cost: p.cost, image: 'https://example.com/image.png' }), /image/);
  store = { ...store, products: [{ ...p, image: 'data:image/svg+xml;base64,AAAA' }] };
  await assert.rejects(exportDemoBackup(store));
});
