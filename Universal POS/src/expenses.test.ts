import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createDemo } from './domain.ts';
import { addExpense, updateExpense, EXPENSE_MAX_CENTS } from './expenses.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

const input = { description: '  Demo rent ', category: ' Rent ', amount: 200000, date: '2026-02-28', method: 'Cash' as const, note: ' Example ' };
test('expenses add and edit immutably with valid details and timestamps', () => {
  const original = createDemo(false);
  const added = addExpense(original, input, new Date('2026-02-01T00:00:00Z'));
  const expense = added.expenses![0];
  assert.equal(original.expenses, undefined); assert.equal(expense.description, 'Demo rent'); assert.equal(expense.category, 'Rent');
  const updated = updateExpense(added, expense.id, { ...input, amount: 350000, method: 'Card' }, new Date('2026-03-01T00:00:00Z'));
  assert.equal(updated.expenses![0].amount, 350000); assert.equal(updated.expenses![0].createdAt, expense.createdAt);
  assert.equal(updated.expenses![0].updatedAt, '2026-03-01T00:00:00.000Z'); assert.equal(added.expenses![0].amount, 200000);
  assert.throws(() => updateExpense(original, 'missing', input), /not be found/);
});
test('expense validation rejects invalid money, dates, fields and methods', () => {
  const store = createDemo(false);
  for (const amount of [0, -1, 1.1, EXPENSE_MAX_CENTS + 1, Number.NaN]) assert.throws(() => addExpense(store, { ...input, amount }));
  for (const date of ['2026-02-29', '2026-13-01', '01/01/2026', '']) assert.throws(() => addExpense(store, { ...input, date }));
  assert.throws(() => addExpense(store, { ...input, category: ' ' }));
  assert.throws(() => addExpense(store, { ...input, note: 'bad\u0000note' }));
  assert.throws(() => addExpense(store, { ...input, method: 'Crypto' as never }));
  assert.doesNotThrow(() => addExpense(store, { ...input, date: '2024-02-29' }));
});
test('expense backups round trip, accept legacy stores and reject invalid or duplicate expenses', async () => {
  const old = createDemo(false);
  assert.equal((await importDemoBackup(await exportDemoBackup(old))).store.expenses, undefined);
  const next = addExpense(old, input);
  assert.deepEqual((await importDemoBackup(await exportDemoBackup(next))).store.expenses, next.expenses);
  await assert.rejects(exportDemoBackup({ ...next, expenses: [...next.expenses!, ...next.expenses!] }));
  await assert.rejects(exportDemoBackup({ ...next, expenses: [{ ...next.expenses![0], date: '2026-02-30' }] }));
});
test('local expense writes reject corruption and stale revisions', async () => {
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'expenses-test');
  const initial = await repo.write(createDemo(false), null);
  const next = addExpense(initial.store, input);
  const saved = await repo.write(next, initial.revision);
  await assert.rejects(repo.write(addExpense(initial.store, { ...input, description: 'Other' }), initial.revision), DemoConflictError);
  await assert.rejects(repo.write({ ...next, expenses: [{ ...next.expenses![0], amount: -1 }] }, saved.revision));
  assert.equal((await repo.load())!.store.expenses![0].description, 'Demo rent');
});
