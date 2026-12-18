import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProduct, completeSale, createDemo, partialRefundSale } from './domain.ts';
import { addCustomer } from './customers.ts';
import { creditBalance, recordCreditPayment } from './credit.ts';
import { addExpense, updateExpense } from './expenses.ts';
import { openCashSession, expectedCash } from './cashRegister.ts';
import { addPurchase, addSupplier, cancelPurchase, paySupplier, purchaseBalance, recordSupplierRefund, supplierRefundDue } from './suppliers.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';

const example = { description: 'Demo rent', category: 'Rent', amount: 200000, date: '2026-12-01', method: 'Cash' as const, note: '' };
test('new cash expenses and supplier payments link atomically; linked amounts cannot be rewritten', async () => {
  let store = openCashSession(createDemo(), 1000000);
  store = addExpense(store, example); const expense = store.expenses![0];
  assert.equal(expectedCash(store.cashSessions![0]), 800000);
  assert.throws(() => updateExpense(store, expense.id, { ...example, amount: 1 }), /cannot be changed/);
  store = updateExpense(store, expense.id, { ...example, note: 'Corrected note' });
  store = addSupplier(store, 'Fictional supplier', '', '');
  store = addPurchase(store, store.suppliers![0].id, 'X', [{ productId: store.products[0].id, quantity: 1, unitCost: 100000 }]);
  store = paySupplier(store, store.purchases![0].id, 100000, 'Cash', '');
  assert.equal(expectedCash(store.cashSessions![0]), 700000);
  assert.equal(store.cashSessions![0].entries.filter(e => e.sourceExpenseId === expense.id).length, 1);
  assert.equal(store.cashSessions![0].entries.filter(e => e.sourceSupplierPaymentId).length, 1);
  const restored = (await importDemoBackup(await exportDemoBackup(store))).store;
  assert.equal(expectedCash(restored.cashSessions![0]), 700000);
  const entry = store.cashSessions![0].entries[0];
  await assert.rejects(exportDemoBackup({ ...store, cashSessions: [{ ...store.cashSessions![0], entries: [{ ...entry, amount: 1 }, ...store.cashSessions![0].entries.slice(1)] }] }));
});
test('partial credit returns reduce debt first then record a cash portion atomically', async () => {
  let store = addCustomer(createDemo(false), { name: 'Fictional', phone: '', address: '', note: '' });
  store = addProduct(store, { name: 'Item', category: 'General', price: 600000, cost: 10000, stock: 2, color: 'peach', icon: 'package' });
  store = openCashSession(store, 0);
  store = completeSale(store, [{ productId: store.products[0].id, quantity: 2 }], [{ method: 'Cash', amount: 500000 }], new Date(), 0, 0, store.customers![0].id, '2026-12-30');
  const sale = store.sales[0]; assert.equal(creditBalance(store, sale), 700000);
  assert.throws(() => partialRefundSale(store, sale.id, [{ saleItemIndex: 0, quantity: 1, restock: true }], 'Return', new Date(), 1), /paid portion/);
  store = partialRefundSale(store, sale.id, [{ saleItemIndex: 0, quantity: 1, restock: true }], 'Return');
  assert.equal(store.refunds![0].creditApplied, 600000); assert.equal(creditBalance(store, sale), 100000);
  store = recordCreditPayment(store, sale.id, 100000, 'Cash', '');
  store = partialRefundSale(store, sale.id, [{ saleItemIndex: 0, quantity: 1, restock: true }], 'Return', new Date(), 600000);
  assert.equal(creditBalance(store, sale), 0); assert.equal(expectedCash(store.cashSessions![0]), 0);
  assert.equal(store.refunds![0].cashAmount, 600000); assert.equal(store.products[0].stock, 2);
  assert.equal(store.cashSessions![0].entries.filter(e => e.sourceRefundId).length, 1);
  const restored = (await importDemoBackup(await exportDemoBackup(store))).store;
  assert.equal(creditBalance(restored, restored.sales[0]), 0);
  await assert.rejects(exportDemoBackup({ ...store, refunds: [{ ...store.refunds![0], cashAmount: 600001 }, ...store.refunds!.slice(1)] }));
});
test('purchase cancellation reverses stock and preserves paid supplier refund due and audit trail', async () => {
  let store = openCashSession(createDemo(), 1000000);
  store = addSupplier(store, 'Fictional', '', ''); const product = store.products[0];
  store = addPurchase(store, store.suppliers![0].id, 'INV', [{ productId: product.id, quantity: 5, unitCost: 100000 }]);
  const id = store.purchases![0].id;
  store = paySupplier(store, id, 200000, 'Cash', '');
  const canceled = cancelPurchase(store, id, 'Incorrect quantity'); const p = canceled.purchases![0];
  assert.equal(canceled.products[0].stock, product.stock); assert.equal(purchaseBalance(p), 0); assert.equal(supplierRefundDue(p), 200000);
  assert.equal(canceled.movements.filter(m => m.purchaseId === id && m.reason === 'purchase_cancel').length, 1);
  assert.throws(() => cancelPurchase(canceled, id, 'Again'), /active purchase/);
  assert.throws(() => paySupplier(canceled, id, 100, 'Cash', ''), /active purchase/);
  assert.throws(() => recordSupplierRefund(canceled, id, 200001, 'Cash', ''), /amount/);
  store = recordSupplierRefund(canceled, id, 100000, 'Cash', 'Partial');
  assert.equal(supplierRefundDue(store.purchases![0]), 100000); assert.equal(expectedCash(store.cashSessions![0]), 900000);
  store = addPurchase(store, store.suppliers![0].id, 'INV', [{ productId: product.id, quantity: 2, unitCost: 100000 }]);
  assert.equal(store.products[0].stock, product.stock + 2);
  assert.equal((await importDemoBackup(await exportDemoBackup(store))).store.purchases!.length, 2);
});
test('purchase cancellation rejects insufficient stock without partial reversal', () => {
  let store = addSupplier(createDemo(false), 'Fictional', '', '');
  store = addProduct(store, { name: 'Item', category: 'General', price: 100, cost: 50, stock: 0, color: 'peach', icon: 'package' });
  store = addPurchase(store, store.suppliers![0].id, 'INV', [{ productId: store.products[0].id, quantity: 2, unitCost: 50 }]);
  const id = store.purchases![0].id;
  store = completeSale(store, [{ productId: store.products[0].id, quantity: 1 }], 'Cash');
  assert.throws(() => cancelPurchase(store, id, 'Example'), /Insufficient stock/);
  assert.equal(store.products[0].stock, 1); assert.equal(store.purchases![0].cancellation, undefined);
});

test('credit backup rejects allocations inconsistent with debt-first policy', async () => {
  let store = addCustomer(createDemo(false), { name: 'Fictional', phone: '', address: '', note: '' });
  store = addProduct(store, { name: 'Item', category: 'General', price: 600000, cost: 10000, stock: 2, color: 'peach', icon: 'package' });
  store = completeSale(store, [{ productId: store.products[0].id, quantity: 2 }], [{ method: 'Cash', amount: 500000 }], new Date(), 0, 0, store.customers![0].id, '2026-12-30');
  store = partialRefundSale(store, store.sales[0].id, [{ saleItemIndex: 0, quantity: 1, restock: true }], 'Return');
  await assert.rejects(exportDemoBackup({ ...store, refunds: [{ ...store.refunds![0], creditApplied: 0, cashAmount: 500000 }] }));
});

test('linked sources cannot be duplicated in backups; closed registers never receive later activity', async () => {
  const { closeCashSession } = await import('./cashRegister.ts');
  let store = openCashSession(createDemo(), 1000000);
  store = addExpense(store, example);
  const session = store.cashSessions![0], entry = session.entries[0];
  await assert.rejects(exportDemoBackup({ ...store, cashSessions: [{ ...session, entries: [entry, { ...entry, id: 'duplicate' }] }] }));
  store = closeCashSession(store, session.id, expectedCash(session));
  store = addExpense(store, { ...example, description: 'After close' });
  store = addSupplier(store, 'Closed test', '', '');
  store = addPurchase(store, store.suppliers![0].id, 'AFTER', [{ productId: store.products[0].id, quantity: 1, unitCost: 100000 }]);
  store = paySupplier(store, store.purchases![0].id, 100000, 'Cash', '');
  store = cancelPurchase(store, store.purchases![0].id, 'Correction');
  store = recordSupplierRefund(store, store.purchases![0].id, 100000, 'Cash', '');
  assert.deepEqual(store.cashSessions![0].entries, session.entries);
  assert.equal(expectedCash(store.cashSessions![0]), 800000);
  await exportDemoBackup(store);
});
