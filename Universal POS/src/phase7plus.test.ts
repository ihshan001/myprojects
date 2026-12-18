import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createDemo, completeSale } from './domain.ts';
import { addCustomer } from './customers.ts';
import { recordCreditPayment } from './credit.ts';
import { creditStatementCsv } from './creditStatement.ts';
import { addExpense, updateExpense } from './expenses.ts';
import { validExpenseAttachment } from './expenseAttachment.ts';
import { addSupplier, addPurchase, updateSupplier } from './suppliers.ts';
import { addCashEntry, closeCashSession, expectedCash, openCashSession, reverseManualCashEntry } from './cashRegister.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

const expense = { description: 'Fictional rent', category: 'Rent', amount: 5000, date: '2026-12-01', method: 'Cash' as const, note: '' };
const attachment = 'data:application/pdf;base64,' + btoa('%PDF-1.4\nfake fictional attachment');
test('expense attachment is bounded, format checked, preserved and removed through validated backup', async () => {
  assert.equal(validExpenseAttachment(attachment), true);
  assert.equal(validExpenseAttachment('data:text/html;base64,PGgxPk9vcHM8L2gxPg=='), false);
  assert.equal(validExpenseAttachment('data:application/pdf;base64,' + btoa('not a pdf')), false);
  assert.equal(validExpenseAttachment('data:application/pdf;base64,' + btoa('%PDF-' + 'x'.repeat(250 * 1024))), false);
  let store = openCashSession(createDemo(), 10000); store = addExpense(store, { ...expense, attachment });
  assert.equal(store.expenses![0].attachment, attachment); assert.equal(expectedCash(store.cashSessions![0]), 5000);
  store = (await importDemoBackup(await exportDemoBackup(store))).store;
  assert.equal(store.expenses![0].attachment, attachment);
  store = updateExpense(store, store.expenses![0].id, { ...expense, attachment: undefined });
  assert.equal(store.expenses![0].attachment, undefined); assert.equal(expectedCash(store.cashSessions![0]), 5000);
  assert.throws(() => addExpense(store, { ...expense, attachment: 'data:image/png;base64,AAAA' }));
});
test('manual register reversal is exact, same-session, traceable and cannot be duplicated or target links', async () => {
  let store = openCashSession(createDemo(), 100000); const sessionId = store.cashSessions![0].id;
  store = addCashEntry(store, sessionId, 'Cash expense', 2000, 'Wrong'); const entry = store.cashSessions![0].entries[0];
  store = addExpense(store, expense);
  const linked = store.cashSessions![0].entries[1];
  assert.throws(() => reverseManualCashEntry(store, sessionId, linked.id, 'No'), /unlinked manual/);
  store = reverseManualCashEntry(store, sessionId, entry.id, 'Correct error');
  assert.equal(expectedCash(store.cashSessions![0]), 95000);
  assert.equal(store.cashSessions![0].entries[2].correctionEntryId, entry.id);
  assert.throws(() => reverseManualCashEntry(store, sessionId, entry.id, 'Again'), /already/);
  assert.throws(() => reverseManualCashEntry(store, sessionId, store.cashSessions![0].entries[2].id, 'Again'), /unlinked manual/);
  await assert.rejects(exportDemoBackup({ ...store, cashSessions: [{ ...store.cashSessions![0], entries: [...store.cashSessions![0].entries, { ...store.cashSessions![0].entries[2], id: 'extra' }] }] }));
  assert.equal((await importDemoBackup(await exportDemoBackup(store))).store.cashSessions![0].entries[2].correctionEntryId, entry.id);
  store = closeCashSession(store, sessionId, 95000); store = openCashSession(store, 95000);
  assert.throws(() => reverseManualCashEntry(store, sessionId, entry.id, 'old'), /open register/);
});
test('supplier edits preserve invoice name and stale snapshots do not overwrite later edits', async () => {
  let store = addSupplier(createDemo(), 'Old name', '', ''); const sid = store.suppliers![0].id;
  store = addPurchase(store, sid, 'A', [{ productId: store.products[0].id, quantity: 1, unitCost: 2000 }]);
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'supplier-edit');
  const original = await repo.write(store, null);
  const updated = updateSupplier(store, sid, 'New name', '123', 'fictional');
  await repo.write(updated, original.revision);
  await assert.rejects(repo.write(updateSupplier(store, sid, 'Stale', '', ''), original.revision), DemoConflictError);
  assert.equal(updated.purchases![0].supplierName, 'Old name');
  assert.equal((await importDemoBackup(await exportDemoBackup(updated))).store.suppliers![0].name, 'New name');
  assert.throws(() => updateSupplier(updated, sid, ' ', '', ''));
});
test('credit CSV includes repayment and outstanding, escapes formulas and separates return semantics', () => {
  let store = addCustomer(createDemo(), { name: '=Fictional', phone: '', address: '', note: '' });
  store = completeSale(store, [{ productId: store.products[0].id, quantity: 1 }], [{ method: 'Cash', amount: 100000 }], new Date(), 0, 0, store.customers![0].id, '2026-12-30');
  store = recordCreditPayment(store, store.sales[0].id, 50000, 'Cash', '=formula');
  const csv = creditStatementCsv(store, store.customers![0].id);
  assert.match(csv, /"'=Fictional"/); assert.match(csv, /"'=formula"/);
  assert.match(csv, /"Repayment"/); assert.match(csv, /"1000\.00"/);
});

test('supplier profile updates retain previous values and validate history', async () => {
  let store = addSupplier(createDemo(false), 'Original', '111', 'Old note'); const id = store.suppliers![0].id;
  store = updateSupplier(store, id, 'New', '222', 'New note', new Date('2026-01-01T00:00:00Z'));
  store = updateSupplier(store, id, 'Latest', '', '', new Date('2026-01-02T00:00:00Z'));
  assert.deepEqual(store.suppliers![0].history!.map(h => h.name), ['Original', 'New']);
  assert.equal((await importDemoBackup(await exportDemoBackup(store))).store.suppliers![0].history!.length, 2);
  await assert.rejects(exportDemoBackup({ ...store, suppliers: [{ ...store.suppliers![0], history: [...store.suppliers![0].history!, store.suppliers![0].history![0]] }] }));
});
