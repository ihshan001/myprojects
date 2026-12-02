import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createDemo } from './domain.ts';
import { addCashEntry, closeCashSession, expectedCash, openCashSession, validCashSessions } from './cashRegister.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

test('blueprint register example and immutable closed session', () => {
  const original = createDemo(false); let store = openCashSession(original, 1_000_000);
  const register = store.cashSessions![0];
  store = addCashEntry(store, register.id, 'Cash sale', 2_500_000, 'Sales example');
  store = addCashEntry(store, register.id, 'Cash expense', 200_000, 'Electricity example');
  store = addCashEntry(store, register.id, 'Cash refund', 100_000, 'Return example');
  assert.equal(expectedCash(store.cashSessions![0]), 3_200_000);
  assert.equal(original.cashSessions, undefined); assert.equal(register.entries.length, 0);
  const closed = closeCashSession(store, register.id, 3_190_000);
  assert.equal(closed.cashSessions![0].counted! - expectedCash(closed.cashSessions![0]), -10_000);
  assert.throws(() => addCashEntry(closed, register.id, 'Cash sale', 100, 'x'), /open register/);
  assert.throws(() => closeCashSession(closed, register.id, 0), /open register/);
  assert.equal(openCashSession(closed, 0).cashSessions!.length, 2);
});
test('rejects duplicate sessions and invalid manual cash inputs', () => {
  const initial = createDemo(false);
  for (const amount of [-1, 1.1, NaN, 100_000_000_001]) assert.throws(() => openCashSession(initial, amount));
  const store = openCashSession(initial, 0); const session = store.cashSessions![0];
  assert.throws(() => openCashSession(store, 0), /Close the current/);
  for (const amount of [0, -1, NaN]) assert.throws(() => addCashEntry(store, session.id, 'Cash sale', amount, 'note'));
  assert.throws(() => addCashEntry(store, session.id, 'Cash sale', 100, '  '));
  assert.throws(() => addCashEntry(store, session.id, 'Cash sale', 100, 'bad\u0000note'));
  assert.throws(() => addCashEntry(store, session.id, 'Bad' as never, 100, 'note'));
  assert.throws(() => closeCashSession(store, session.id, -1));
  assert.equal(validCashSessions([session, { ...session, id: 'different' }]), false);
  assert.equal(validCashSessions([{ ...session, counted: 0 }]), false);
});
test('backups preserve sessions, reject invalid entries and accept older snapshots', async () => {
  const base = createDemo(false); const first = openCashSession(base, 100);
  const store = addCashEntry(first, first.cashSessions![0].id, 'Cash addition', 50, 'Change');
  assert.deepEqual((await importDemoBackup(await exportDemoBackup(store))).store.cashSessions, store.cashSessions);
  assert.equal((await importDemoBackup(await exportDemoBackup(base))).store.cashSessions, undefined);
  await assert.rejects(exportDemoBackup({ ...store, cashSessions: [{ ...store.cashSessions![0], entries: [{ ...store.cashSessions![0].entries[0], amount: -1 }] }] }));
  await assert.rejects(exportDemoBackup({ ...store, cashSessions: [store.cashSessions![0], store.cashSessions![0]] }));
});
test('repository rejects stale and corrupt register writes', async () => {
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'register-test');
  const initial = await repo.write(createDemo(false), null);
  const first = openCashSession(initial.store, 100);
  const saved = await repo.write(first, initial.revision);
  await assert.rejects(repo.write(openCashSession(initial.store, 500), initial.revision), DemoConflictError);
  await assert.rejects(repo.write({ ...first, cashSessions: [{ ...first.cashSessions![0], counted: 0 }] }, saved.revision));
  assert.equal((await repo.load())!.store.cashSessions![0].opening, 100);
});

test('cash sales link atomically at net cash after change, but card and closed sessions do not', async () => {
  const { completeSale } = await import('./domain.ts');
  let store = openCashSession(createDemo(), 100000);
  const p = store.products[0];
  store = completeSale(store, [{ productId: p.id, quantity: 1 }], [{ method: 'Cash', amount: 200000 }, { method: 'Card', amount: 100000 }]);
  const entry = store.cashSessions![0].entries[0];
  assert.equal(entry.amount, 150000); assert.equal(entry.sourceSaleId, store.sales[0].id);
  assert.equal(expectedCash(store.cashSessions![0]), 250000);
  store = completeSale(store, [{ productId: p.id, quantity: 1 }], 'Card');
  assert.equal(store.cashSessions![0].entries.length, 1);
  const json = await exportDemoBackup(store);
  assert.equal((await importDemoBackup(json)).store.cashSessions![0].entries[0].sourceSaleId, store.sales[1].id);
  await assert.rejects(exportDemoBackup({ ...store, cashSessions: [{ ...store.cashSessions![0], entries: [{ ...entry, amount: 1 }] }] }));
  store = closeCashSession(store, store.cashSessions![0].id, 250000);
  store = completeSale(store, [{ productId: p.id, quantity: 1 }], 'Cash');
  assert.equal(store.cashSessions![0].entries.length, 1);
});
