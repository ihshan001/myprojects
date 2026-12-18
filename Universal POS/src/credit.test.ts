import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { addProduct, completeSale, createDemo, refundSale } from './domain.ts';
import { addCustomer } from './customers.ts';
import { creditBalance, recordCreditPayment } from './credit.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

function fixture() {
  let store = addCustomer(createDemo(false), { name: 'Fictional Buyer', phone: '', address: '', note: '' });
  store = addProduct(store, { name: 'Example item', category: 'General', price: 1200000, cost: 500000, stock: 3, color: 'peach', icon: 'package' });
  return store;
}
test('blueprint credit example, bounded payments and debt-first return', () => {
  let store = fixture(); const customer = store.customers![0]; const product = store.products[0];
  store = completeSale(store, [{ productId: product.id, quantity: 1 }], [{ method: 'Cash', amount: 500000 }], new Date(), 0, 0, customer.id, '2026-12-30');
  const sale = store.sales[0]; assert.equal(creditBalance(store, sale), 700000); assert.equal(store.products[0].stock, 2);
  store = recordCreditPayment(store, sale.id, 200000, 'Cash', 'Example');
  assert.equal(creditBalance(store, sale), 500000);
  const returned = refundSale(store, sale.id, 'Return');
  assert.equal(returned.refunds![0].creditApplied, 500000);
  assert.equal(creditBalance(returned, sale), 0);
  assert.throws(() => recordCreditPayment(store, sale.id, 500001, 'Cash', ''), /amount/);
  const settled = recordCreditPayment(store, sale.id, 500000, 'Card', 'Final');
  assert.equal(creditBalance(settled, sale), 0);
  assert.equal(refundSale(settled, sale.id, 'Return').products[0].stock, 3);
});
test('credit requires customer, valid date, and a real outstanding balance', () => {
  const store = fixture(), cart = [{ productId: store.products[0].id, quantity: 1 }], customer = store.customers![0].id;
  assert.throws(() => completeSale(store, cart, [], new Date(), 0, 0, undefined, '2026-12-30'), /customer/);
  assert.throws(() => completeSale(store, cart, [], new Date(), 0, 0, customer, '2026-02-30'), /date/);
  assert.throws(() => completeSale(store, cart, 'Cash', new Date(), 0, 0, customer, '2026-12-30'), /amount/);
  assert.throws(() => completeSale(store, cart, [], new Date(), 0, 0, customer), /fully paid/);
  const unpaid = completeSale(store, cart, [], new Date(), 0, 0, customer, '2026-12-30');
  assert.equal(creditBalance(unpaid, unpaid.sales[0]), 1200000);
});
test('credit repayments survive backup and bad balances/stale writes fail closed', async () => {
  let store = fixture(); store = completeSale(store, [{ productId: store.products[0].id, quantity: 1 }], [], new Date(), 0, 0, store.customers![0].id, '2026-12-30');
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'credit-test');
  const initial = await repo.write(store, null);
  const next = recordCreditPayment(store, store.sales[0].id, 200000, 'Cash', '');
  const saved = await repo.write(next, initial.revision);
  assert.equal(creditBalance((await importDemoBackup(await exportDemoBackup(next))).store, next.sales[0]), 1000000);
  await assert.rejects(repo.write(next, initial.revision), DemoConflictError);
  const invalid = { ...next, creditPayments: [{ ...next.creditPayments![0], amount: 2000000 }] };
  await assert.rejects(repo.write(invalid, saved.revision));
  await assert.rejects(exportDemoBackup(invalid));
  await assert.rejects(exportDemoBackup({ ...next, creditPayments: [next.creditPayments![0], next.creditPayments![0]] }));
});

test('cash credit payments update the open register exactly once in the same snapshot', async () => {
  const { openCashSession, expectedCash } = await import('./cashRegister.ts');
  let store = openCashSession(fixture(), 100000);
  store = completeSale(store, [{ productId: store.products[0].id, quantity: 1 }], [{ method: 'Cash', amount: 500000 }], new Date(), 0, 0, store.customers![0].id, '2026-12-30');
  store = recordCreditPayment(store, store.sales[0].id, 200000, 'Cash', '');
  assert.equal(store.cashSessions![0].entries.length, 2);
  assert.equal(expectedCash(store.cashSessions![0]), 800000);
  assert.equal(store.cashSessions![0].entries[1].sourceCreditPaymentId, store.creditPayments![0].id);
  const backup = await exportDemoBackup(store);
  assert.equal(expectedCash((await importDemoBackup(backup)).store.cashSessions![0]), 800000);
  const duplicate = { ...store, cashSessions: [{ ...store.cashSessions![0], entries: [...store.cashSessions![0].entries, { ...store.cashSessions![0].entries[1], id: 'different' }] }] };
  await assert.rejects(exportDemoBackup(duplicate));
  await assert.rejects(exportDemoBackup({ ...store, creditPayments: [null] as never }));
});
