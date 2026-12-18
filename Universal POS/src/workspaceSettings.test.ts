import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemo, completeSale } from './domain.ts';
import { importDemoBackup, exportDemoBackup } from './demoBackup.ts';
import { cleanBusinessDetails, defaultPreferences, validBusinessDetails, validBusinessPreferences } from './workspaceSettings.ts';

test('business details and preferences are validated and survive backup restore', async () => {
  const details = cleanBusinessDetails({ owner: ' Fictional owner ', phone: ' 123 ', address: ' Demo street ', logo: 'data:image/png;base64,aGVsbG8=' });
  const preferences = { taxEnabled: false, paymentMethods: ['Card' as const] };
  assert.ok(validBusinessDetails(details)); assert.ok(validBusinessPreferences(preferences));
  assert.equal(validBusinessDetails({ ...details, owner: 'bad\u0000name' }), false);
  assert.equal(validBusinessPreferences({ taxEnabled: true, paymentMethods: [] }), false);
  assert.equal(validBusinessPreferences({ taxEnabled: true, paymentMethods: ['Cash', 'Cash'] }), false);
  const store = { ...createDemo(), businessDetails: details, businessPreferences: preferences, printerSettings: { paperWidth: '58mm' as const } };
  const restored = (await importDemoBackup(await exportDemoBackup(store))).store;
  assert.deepEqual(restored.businessDetails, details); assert.deepEqual(restored.businessPreferences, preferences); assert.equal(restored.printerSettings?.paperWidth, '58mm');
});

test('demo checkout enforces saved tax and enabled payment preferences without changing old defaults', () => {
  const initial = createDemo(); const cart = [{ productId: initial.products[0].id, quantity: 1 }];
  const store = { ...initial, businessPreferences: { taxEnabled: false, paymentMethods: ['Card' as const] } };
  assert.throws(() => completeSale(store, cart, 'Cash'), /payment method/);
  assert.throws(() => completeSale(store, cart, 'Card', new Date(), 0, 500), /Tax calculations are disabled/);
  const next = completeSale(store, cart, 'Card'); assert.equal(next.sales[0].payment, 'Card');
  assert.ok(defaultPreferences().paymentMethods.includes('Cash'));
  assert.equal(completeSale(initial, cart, 'Cash').sales.length, 1);
});
