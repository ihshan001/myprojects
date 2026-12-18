import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemo } from './domain.ts';
import { addExpense, reverseExpense, updateExpense } from './expenses.ts';
import { expenseCsv, expenseReportRows } from './expenseReport.ts';
import { closeCashSession, expectedCash, openCashSession } from './cashRegister.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { IDBFactory } from 'fake-indexeddb';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

const input = { description: 'Fictional expense', category: 'Rent', amount: 20000, date: '2026-01-01', method: 'Cash' as const, note: '' };
test('expense reversal adds an open-session correction and preserves period reporting', async () => {
  let store = openCashSession(createDemo(false), 100000);
  store = addExpense(store, input, new Date('2026-01-01T10:00:00Z'));
  const id = store.expenses![0].id;
  assert.throws(() => reverseExpense(store, id, '2025-12-31', 'Mistake'), /date/);
  store = reverseExpense(store, id, '2026-02-01', 'Incorrect entry', new Date('2026-02-01T10:00:00Z'));
  assert.equal(expectedCash(store.cashSessions![0]), 100000);
  assert.equal(store.cashSessions![0].entries[1].sourceExpenseReversalId, store.expenses![0].reversal!.id);
  const rows = expenseReportRows(store.expenses!); assert.equal(rows[0].amount, 20000); assert.equal(rows[1].amount, -20000);
  assert.equal(rows[0].date, '2026-01-01'); assert.equal(rows[1].date, '2026-02-01');
  assert.match(expenseCsv(rows), /"-200\.00"/); assert.match(expenseCsv(rows), /"Reversal"/);
  assert.throws(() => reverseExpense(store, id, '2026-02-02', 'Again'), /already/);
  assert.throws(() => updateExpense(store, id, input), /reversed/);
  const roundTrip = (await importDemoBackup(await exportDemoBackup(store))).store;
  assert.equal(expectedCash(roundTrip.cashSessions![0]), 100000); assert.equal(roundTrip.expenses![0].reversal!.reason, 'Incorrect entry');
  const session = store.cashSessions![0];
  await assert.rejects(exportDemoBackup({ ...store, cashSessions: [{ ...session, entries: [session.entries[0], { ...session.entries[1], amount: 1 }] }] }));
  await assert.rejects(exportDemoBackup({ ...store, cashSessions: [{ ...session, entries: [...session.entries, { ...session.entries[1], id: 'dup' }] }] }));
});
test('reversing an expense from a closed session never modifies it or a later register', async () => {
  let store = openCashSession(createDemo(false), 100000);
  store = addExpense(store, input); const id = store.expenses![0].id;
  store = closeCashSession(store, store.cashSessions![0].id, 80000); const closed = store.cashSessions![0];
  store = openCashSession(store, 80000);
  store = reverseExpense(store, id, '2026-02-01', 'Correction');
  assert.deepEqual(store.cashSessions![1], closed); assert.equal(store.cashSessions![0].entries.length, 0); assert.equal(expectedCash(store.cashSessions![0]), 80000);
  await exportDemoBackup(store);
});
test('stale reversal cannot overwrite a concurrent change', async () => {
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'expense-reversal');
  let store = addExpense(createDemo(false), input); const id = store.expenses![0].id;
  const first = await repo.write(store, null); store = reverseExpense(store, id, '2026-02-01', 'Mistake');
  await repo.write(store, first.revision);
  await assert.rejects(repo.write(reverseExpense(first.store, id, '2026-02-01', 'Stale'), first.revision), DemoConflictError);
});

test('possible expense duplicates are warnings only, ignore reversals and the edited record', async () => {
  const { possibleDuplicateExpenses } = await import('./expenses.ts');
  let store = addExpense(createDemo(false), input); const first = store.expenses![0];
  assert.equal(possibleDuplicateExpenses(store.expenses!, { ...input, description: '  FICTIONAL EXPENSE ' }).length, 1);
  assert.equal(possibleDuplicateExpenses(store.expenses!, input, first.id).length, 0);
  assert.equal(possibleDuplicateExpenses(store.expenses!, { ...input, date: '2026-01-02' }).length, 0);
  assert.equal(possibleDuplicateExpenses(store.expenses!, { ...input, amount: NaN }).length, 0);
  store = reverseExpense(store, first.id, '2026-01-02', 'Mistaken');
  assert.equal(possibleDuplicateExpenses(store.expenses!, input).length, 0);
  store = addExpense(store, input); assert.equal(store.expenses!.length, 2);
});
