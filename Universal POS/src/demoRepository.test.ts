import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { createDemoRepository, DemoConflictError, LEGACY_KEY } from './demoRepository.ts';
import { createDemo } from './domain.ts';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, removeItem: (key: string) => { data.delete(key); }, setItem: (key: string, value: string) => { data.set(key, value); } };
}
test('fresh demo starts empty and saves complete snapshots transactionally', async () => {
  const repo = createDemoRepository(new IDBFactory(), memoryStorage());
  assert.equal(await repo.load(), null);
  const initial = createDemo();
  const saved = await repo.write(initial, null);
  assert.equal(saved.revision, 1);
  const changed = { ...initial, shopName: 'Demo shop' };
  const next = await repo.write(changed, saved.revision);
  assert.equal(next.revision, 2);
  assert.equal((await repo.load())?.store.shopName, 'Demo shop');
});
test('old localStorage demo migrates without losing its products or history', async () => {
  const store = createDemo();
  const old = memoryStorage({ [LEGACY_KEY]: JSON.stringify(store) });
  const repo = createDemoRepository(new IDBFactory(), old);
  const migrated = await repo.load();
  assert.deepEqual(migrated?.store, store);
  assert.equal(migrated?.revision, 1);
  assert.equal(old.getItem(LEGACY_KEY), null);
  assert.deepEqual(await repo.load(), migrated);
});
test('corrupt legacy data is not deleted or replaced', async () => {
  const old = memoryStorage({ [LEGACY_KEY]: '{broken' });
  const repo = createDemoRepository(new IDBFactory(), old);
  await assert.rejects(repo.load(), /not been removed/);
  assert.equal(old.getItem(LEGACY_KEY), '{broken');
  await assert.rejects(repo.load(), /not been removed/);
});
test('concurrent writers cannot silently overwrite one another', async () => {
  const factory = new IDBFactory(); const old = memoryStorage();
  const a = createDemoRepository(factory, old), b = createDemoRepository(factory, old);
  const store = createDemo(); const initial = await a.write(store, null);
  const results = await Promise.allSettled([
    a.write({ ...store, shopName: 'First' }, initial.revision),
    b.write({ ...store, shopName: 'Second' }, initial.revision),
  ]);
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
  const rejected = results.find(x => x.status === 'rejected');
  assert.ok(rejected?.status === 'rejected' && rejected.reason instanceof DemoConflictError);
  const current = await a.load();
  assert.equal(current?.revision, 2);
  assert.ok(current?.store.shopName === 'First' || current?.store.shopName === 'Second');
});
test('simultaneous legacy migration preserves one authoritative record', async () => {
  const factory = new IDBFactory(), store = createDemo();
  const old = memoryStorage({ [LEGACY_KEY]: JSON.stringify(store) });
  const a = createDemoRepository(factory, old), b = createDemoRepository(factory, old);
  const [first, second] = await Promise.all([a.load(), b.load()]);
  assert.deepEqual(first, second);
  assert.deepEqual(first?.store, store);
});
test('database open failure leaves legacy data untouched', async () => {
  const store = createDemo(), raw = JSON.stringify(store);
  const old = memoryStorage({ [LEGACY_KEY]: raw });
  const broken = { open() { throw new Error('Storage unavailable'); } } as unknown as IDBFactory;
  const repo = createDemoRepository(broken, old);
  await assert.rejects(repo.load(), /Storage unavailable/);
  assert.equal(old.getItem(LEGACY_KEY), raw);
});

test('structurally corrupt legacy data is never migrated or removed', async () => {
  const bad = { ...createDemo(), products: [null] };
  const raw = JSON.stringify(bad); const old = memoryStorage({ [LEGACY_KEY]: raw });
  const repo = createDemoRepository(new IDBFactory(), old);
  await assert.rejects(repo.load(), /not been removed/);
  assert.equal(old.getItem(LEGACY_KEY), raw);
});
test('rejects corrupt nested snapshots before replacing existing data', async () => {
  const repo = createDemoRepository(new IDBFactory(), memoryStorage());
  const original = await repo.write(createDemo(), null);
  const broken = { ...original.store, customers: [null] } as unknown as typeof original.store;
  await assert.rejects(repo.write(broken, original.revision), /Invalid demo data/);
  assert.deepEqual(await repo.load(), original);
});

test('destructive replacement keeps one atomic checkpoint across repository instances and undo consumes it', async () => {
  const factory = new IDBFactory(); const old = memoryStorage();
  const repo = createDemoRepository(factory, old); const original = await repo.write(createDemo(), null);
  const replaced = await repo.write({ ...original.store, shopName: 'Replacement' }, original.revision, { checkpoint: true });
  const reopened = createDemoRepository(factory, old);
  assert.equal(await reopened.hasRecovery(replaced.revision), true);
  const recovered = await reopened.undoRecovery(replaced.revision);
  assert.deepEqual(recovered.store, original.store);
  assert.equal(recovered.revision, replaced.revision + 1);
  assert.equal(await reopened.hasRecovery(recovered.revision), false);
  await assert.rejects(reopened.undoRecovery(recovered.revision));
});
test('a later save invalidates the checkpoint; stale writers cannot recover or replace data', async () => {
  const factory = new IDBFactory(); const old = memoryStorage();
  const a = createDemoRepository(factory, old), b = createDemoRepository(factory, old);
  const initial = await a.write(createDemo(), null);
  const replaced = await a.write({ ...initial.store, shopName: 'Replaced' }, initial.revision, { checkpoint: true });
  await assert.rejects(b.undoRecovery(initial.revision), DemoConflictError);
  await assert.rejects(b.write(initial.store, initial.revision, { checkpoint: true }), DemoConflictError);
  assert.equal(await a.hasRecovery(replaced.revision), true);
  const changed = await a.write({ ...replaced.store, shopName: 'Later edit' }, replaced.revision);
  assert.equal(await a.hasRecovery(changed.revision), false);
  await assert.rejects(a.undoRecovery(changed.revision));
  assert.equal((await a.load())?.store.shopName, 'Later edit');
});

test('simultaneous recovery attempts have a single winner and retain monotonic revisions', async () => {
  const factory = new IDBFactory(), old = memoryStorage();
  const a = createDemoRepository(factory, old), b = createDemoRepository(factory, old);
  const first = await a.write(createDemo(), null);
  const replacement = await a.write({ ...first.store, shopName: 'Replacement' }, first.revision, { checkpoint: true });
  const results = await Promise.allSettled([a.undoRecovery(replacement.revision), b.undoRecovery(replacement.revision)]);
  assert.equal(results.filter(item => item.status === 'fulfilled').length, 1);
  const failed = results.find(item => item.status === 'rejected');
  assert.ok(failed?.status === 'rejected' && failed.reason instanceof DemoConflictError);
  const current = await a.load();
  assert.deepEqual(current?.store, first.store);
  assert.equal(current?.revision, replacement.revision + 1);
});
test('a rejected invalid replacement leaves the checkpoint and active workspace intact', async () => {
  const repo = createDemoRepository(new IDBFactory(), memoryStorage());
  const original = await repo.write(createDemo(), null);
  const replaced = await repo.write({ ...original.store, shopName: 'Replacement' }, original.revision, { checkpoint: true });
  await assert.rejects(repo.write({ ...original.store, products: [null] } as unknown as typeof original.store, replaced.revision, { checkpoint: true }));
  assert.deepEqual(await repo.load(), replaced);
  assert.equal(await repo.hasRecovery(replaced.revision), true);
  assert.deepEqual((await repo.undoRecovery(replaced.revision)).store, original.store);
});

test('an aborted replacement rolls back both workspace and recovery checkpoint', async () => {
  const repo = createDemoRepository(new IDBFactory(), memoryStorage());
  const original = await repo.write(createDemo(), null);
  const firstReplacement = await repo.write({ ...original.store, shopName: 'First replacement' }, original.revision, { checkpoint: true });
  const originalPut = IDBObjectStore.prototype.put;
  let firstRequest: IDBRequest<IDBValidKey> | undefined;
  IDBObjectStore.prototype.put = function (value: unknown, key?: IDBValidKey) {
    if (key === 'recovery') { firstRequest = originalPut.call(this, value, key); return firstRequest; }
    if (key === 'demo' && firstRequest) { this.transaction.abort(); return firstRequest; }
    return originalPut.call(this, value, key);
  };
  try {
    await assert.rejects(repo.write({ ...original.store, shopName: 'Failed replacement' }, firstReplacement.revision, { checkpoint: true }));
  } finally { IDBObjectStore.prototype.put = originalPut; }
  assert.deepEqual(await repo.load(), firstReplacement);
  assert.equal(await repo.hasRecovery(firstReplacement.revision), true);
  assert.deepEqual((await repo.undoRecovery(firstReplacement.revision)).store, original.store);
});

test('invalid return references and cumulative quantities are rejected without replacing data', async () => {
  const { completeSale, partialRefundSale, refundSale } = await import('./domain.ts');
  const base = createDemo();
  const saleStore = completeSale(base, [{ productId: base.products[0].id, quantity: 2 }], 'Cash');
  const partial = partialRefundSale(saleStore, saleStore.sales[0].id, [{ saleItemIndex: 0, quantity: 1, restock: false }], 'Return');
  const repo = createDemoRepository(new IDBFactory(), memoryStorage());
  const saved = await repo.write(partial, null);
  const refund = partial.refunds![0];
  for (const broken of [
    { ...partial, refunds: [{ ...refund, saleId: 'missing' }] },
    { ...partial, refunds: [{ ...refund, items: [{ saleItemIndex: 1, quantity: 1, restock: false }] }] },
    { ...partial, refunds: [refund, { ...refund, id: 'duplicate-return', items: [{ saleItemIndex: 0, quantity: 2, restock: false }] }] },
    { ...partial, refunds: [{ ...refund, amount: saleStore.sales[0].total + 1 }] },
    { ...partial, sales: [{ ...saleStore.sales[0], items: [{ ...saleStore.sales[0].items[0], quantity: 0 }] }] },
  ]) await assert.rejects(repo.write(broken, saved.revision), /Invalid demo data/);
  assert.deepEqual(await repo.load(), saved);
  // Old full-return records remain supported.
  const legacy = refundSale(saleStore, saleStore.sales[0].id, 'Legacy');
  await repo.write(legacy, saved.revision);
});

test('corrupt legacy return records are preserved instead of migrated', async () => {
  const { completeSale, partialRefundSale } = await import('./domain.ts');
  let store = createDemo(); store = completeSale(store, [{ productId: store.products[0].id, quantity: 1 }], 'Cash');
  store = partialRefundSale(store, store.sales[0].id, [{ saleItemIndex: 0, quantity: 1, restock: false }], 'Return');
  store.refunds![0].items![0].quantity = 2;
  const raw = JSON.stringify(store); const old = memoryStorage({ [LEGACY_KEY]: raw });
  const repo = createDemoRepository(new IDBFactory(), old);
  await assert.rejects(repo.load(), /not been removed/);
  assert.equal(old.getItem(LEGACY_KEY), raw);
});

test('a corrupt IndexedDB return record is rejected without deleting or overwriting it', async () => {
  const { completeSale, partialRefundSale } = await import('./domain.ts');
  const factory = new IDBFactory(); const repo = createDemoRepository(factory, memoryStorage());
  let store = createDemo(); store = completeSale(store, [{ productId: store.products[0].id, quantity: 1 }], 'Cash');
  store = partialRefundSale(store, store.sales[0].id, [{ saleItemIndex: 0, quantity: 1, restock: false }], 'Return');
  const saved = await repo.write(store, null);
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = factory.open('universal-pos-demo'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
  const broken = structuredClone(saved); broken.store.refunds![0].items![0].quantity = 2;
  await new Promise<void>((resolve, reject) => { const tx = db.transaction('workspace', 'readwrite'); tx.objectStore('workspace').put(broken, 'demo'); tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error); });
  await assert.rejects(repo.load(), /invalid or could not be read/);
  await assert.rejects(repo.write(store, saved.revision));
  const stored = await new Promise<unknown>((resolve, reject) => { const req = db.transaction('workspace').objectStore('workspace').get('demo'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
  assert.deepEqual(stored, broken);
  db.close();
});
