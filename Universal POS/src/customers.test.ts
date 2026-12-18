import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createDemo } from './domain.ts';
import { addCustomer, updateCustomer } from './customers.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

const details = { name: '  Sample customer  ', phone: '  070 000 0000 ', address: '  Test lane ', note: ' Example only  ' };
test('customers are locally added, edited and archived without mutating older snapshots', () => {
  const base = createDemo(false);
  const added = addCustomer(base, details, new Date('2026-01-01T00:00:00Z'));
  assert.equal(base.customers, undefined);
  const c = added.customers![0];
  assert.equal(c.name, 'Sample customer'); assert.equal(c.phone, '070 000 0000'); assert.equal(c.archived, false);
  const edited = updateCustomer(added, c.id, { ...details, name: 'Sample updated' }, true, new Date('2026-02-01T00:00:00Z'));
  assert.equal(edited.customers![0].createdAt, c.createdAt);
  assert.equal(edited.customers![0].updatedAt, '2026-02-01T00:00:00.000Z');
  assert.equal(edited.customers![0].archived, true);
  assert.equal(added.customers![0].archived, false);
  assert.equal(updateCustomer(edited, c.id, details, false).customers![0].archived, false);
  assert.throws(() => updateCustomer(base, c.id, details, false), /not be found/);
  assert.throws(() => addCustomer(base, { ...details, name: '   ' }), /Name/);
  assert.throws(() => addCustomer(base, { ...details, phone: 'a'.repeat(41) }), /Phone/);
  assert.throws(() => addCustomer(base, { ...details, note: 'bad\u0000note' }), /Note/);
});
test('backups preserve customers, accept legacy stores, and reject malformed customers', async () => {
  const base = createDemo(false);
  assert.equal((await importDemoBackup(await exportDemoBackup(base))).store.customers, undefined);
  const added = addCustomer(base, details);
  const saved = await importDemoBackup(await exportDemoBackup(added));
  assert.deepEqual(saved.store.customers, added.customers);
  await assert.rejects(exportDemoBackup({ ...added, customers: [...added.customers!, ...added.customers!] }));
  await assert.rejects(exportDemoBackup({ ...added, customers: [{ ...added.customers![0], name: ' ' }] }));
});
test('stale customer writes are rejected without replacing another tab’s changes', async () => {
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'customer-test');
  const initial = await repo.write(createDemo(false), null);
  await repo.write(addCustomer(initial.store, { ...details, name: 'First' }), initial.revision);
  await assert.rejects(repo.write(addCustomer(initial.store, { ...details, name: 'Second' }), initial.revision), DemoConflictError);
  assert.equal((await repo.load())!.store.customers![0].name, 'First');
});

test('checkout links active customer by ID with a stable name snapshot and backup integrity', async () => {
  const { completeSale, refundSale } = await import('./domain.ts');
  let store = addCustomer(createDemo(), details);
  const customer = store.customers![0]; const cart = [{ productId: store.products[0].id, quantity: 1 }];
  store = completeSale(store, cart, 'Cash', new Date('2026-02-01T00:00:00Z'), 0, 0, customer.id);
  assert.equal(store.sales[0].customerId, customer.id);
  assert.equal(store.sales[0].customerName, 'Sample customer');
  store = updateCustomer(store, customer.id, { ...details, name: 'Changed name' }, true);
  assert.equal(store.sales[0].customerName, 'Sample customer');
  assert.throws(() => completeSale(store, cart, 'Cash', new Date(), 0, 0, customer.id), /active customer/);
  assert.throws(() => completeSale(store, cart, 'Cash', new Date(), 0, 0, 'missing'), /active customer/);
  const refunded = refundSale(store, store.sales[0].id, 'Return');
  const restored = await importDemoBackup(await exportDemoBackup(refunded));
  assert.equal(restored.store.sales[0].customerId, customer.id);
  assert.equal(restored.store.sales[0].customerName, 'Sample customer');
  assert.equal(restored.store.refunds![0].amount, store.sales[0].total);
  await assert.rejects(exportDemoBackup({ ...store, customers: [] }));
  await assert.rejects(exportDemoBackup({ ...store, sales: [{ ...store.sales[0], customerName: undefined }] }));
  await assert.rejects(exportDemoBackup({ ...store, sales: [{ ...store.sales[0], payment: 'Card' }] }));
});
