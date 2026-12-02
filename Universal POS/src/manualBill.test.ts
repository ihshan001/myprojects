import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { completeManualBill, createDemo, partialRefundSale, refundSale, type Store } from './domain.ts';
import { addCustomer } from './customers.ts';
import { openCashSession, expectedCash } from './cashRegister.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

test('manual bill records payment and customer without inventory movement and survives backup', async () => {
  let store = openCashSession(createDemo(), 1000);
  store = addCustomer(store, { name: 'Fictional customer', phone: '', address: '', note: '' });
  const customer = store.customers![0]; const products = structuredClone(store.products); const movements = structuredClone(store.movements);
  const result = completeManualBill(store, 12550, 'Counter bill', [{ method: 'Cash', amount: 13000 }], customer.id);
  assert.deepEqual(result.products, products); assert.deepEqual(result.movements, movements);
  const sale = result.sales[0]; assert.equal(sale.kind, 'manual'); assert.equal(sale.total, 12550); assert.equal(sale.change, 450);
  assert.deepEqual(sale.items, []); assert.equal(sale.customerName, customer.name); assert.equal(expectedCash(result.cashSessions![0]), 13550);
  assert.throws(() => refundSale(result, sale.id, 'Refund'), /not supported/);
  assert.throws(() => partialRefundSale(result, sale.id, [], 'Refund'), /not supported/);
  assert.deepEqual((await importDemoBackup(await exportDemoBackup(result))).store.sales[0], sale);
  for (const amount of [0, -1, 0.5, NaN, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => completeManualBill(store, amount, '', 'Cash'));
  assert.throws(() => completeManualBill(store, 100, '\u0000', 'Cash'));
  assert.throws(() => completeManualBill(store, 100, '', [{ method: 'Card', amount: 120 }]));
  assert.throws(() => completeManualBill(store, 100, '', [{ method: 'Cash', amount: 99 }]));
  assert.throws(() => completeManualBill(store, 100, '', 'Cash', 'missing'), /customer/i);
});

test('invalid manual sales and stale writes fail closed', async () => {
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'manual-bills');
  const initial = await repo.write(createDemo(), null);
  const bill = completeManualBill(initial.store, 1000, '', 'Card');
  await repo.write({ ...initial.store, shopName: 'Updated' }, initial.revision);
  await assert.rejects(repo.write(bill, initial.revision), DemoConflictError);
  assert.equal((await repo.load())!.store.sales.length, 0);
  const sale = bill.sales[0];
  const invalids: Store[] = [
    { ...bill, sales: [{ ...sale, manualAmount: 1001 }] },
    { ...bill, sales: [{ ...sale, items: [{ productId: bill.products[0].id, name: 'Fake', quantity: 1, price: 1000, cost: 0 }] }] },
    { ...bill, movements: [...bill.movements, { id: 'invalid', productId: bill.products[0].id, quantity: -1, reason: 'sale', createdAt: sale.createdAt, saleId: sale.id }] },
    { ...bill, refunds: [{ id: 'invalid', saleId: sale.id, createdAt: sale.createdAt, amount: 1000, note: 'Invalid' }] },
  ];
  for (const invalid of invalids) { await assert.rejects(exportDemoBackup(invalid)); await assert.rejects(repo.write(invalid, 2)); }
});
