/**
 * Cash, distributors, approvals and diagnostics — the bookkeeping that was
 * listed as not built. These exercise the real SQL through a fake Database
 * adapter, so a broken statement fails here rather than on a phone.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import {
  listCashAccounts, saveCashAccount, recordCashMovement, transferCash,
  listCashMovements, saveService, listServices, retireService,
  saveDistributor, distributorHeadroom, requestApproval, decideApproval, listApprovals,
  runDiagnostics, savePlace, listPlaces, setStaffPermission, listStaffPermissions,
} from '../.test-build/db/repositories/operations.js';

/** Adapts node:sqlite to the app's async Database interface. */
function adapter(sqlite: DatabaseSync) {
  return {
    async run(sql: string, ...params: unknown[]) {
      const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
      const r = sqlite.prepare(sql).run(...(flat as never[]));
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    async all(sql: string, ...params: unknown[]) {
      const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
      return sqlite.prepare(sql).all(...(flat as never[]));
    },
    async get(sql: string, ...params: unknown[]) {
      const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
      return sqlite.prepare(sql).get(...(flat as never[])) ?? null;
    },
    async exec(sql: string) { sqlite.exec(sql); },
    async transaction(fn: (tx: unknown) => Promise<unknown>) {
      sqlite.exec('BEGIN');
      try { const r = await fn(adapter(sqlite)); sqlite.exec('COMMIT'); return r; }
      catch (e) { sqlite.exec('ROLLBACK'); throw e; }
    },
  } as never;
}

function shop() {
  const sqlite = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const s of m.statements) sqlite.exec(s);
  const ts = new Date().toISOString();
  sqlite.prepare('INSERT INTO business (id,name,created_at,updated_at) VALUES (?,?,?,?)').run('B', 'Shop', ts, ts);
  return { sqlite, db: adapter(sqlite) };
}

test('a cash account balance is opening plus movements, never a stored number', async () => {
  const { db } = shop();
  const id = await saveCashAccount(db, { businessId: 'B', name: 'Till', openingMinor: 10000 });
  await recordCashMovement(db, { businessId: 'B', accountId: id, direction: 'in', amountMinor: 5000 });
  await recordCashMovement(db, { businessId: 'B', accountId: id, direction: 'out', amountMinor: 2500 });
  const [acc] = await listCashAccounts(db, 'B');
  assert.equal(acc.openingMinor, 10000);
  assert.equal(acc.balanceMinor, 12500);
});

test('a zero or negative movement is refused', async () => {
  const { db } = shop();
  const id = await saveCashAccount(db, { businessId: 'B', name: 'Till' });
  await assert.rejects(() => recordCashMovement(db, { businessId: 'B', accountId: id, direction: 'in', amountMinor: 0 }));
  await assert.rejects(() => recordCashMovement(db, { businessId: 'B', accountId: id, direction: 'in', amountMinor: -5 }));
});

test('transferring between accounts leaves the total unchanged', async () => {
  const { db } = shop();
  const till = await saveCashAccount(db, { businessId: 'B', name: 'Till', openingMinor: 20000 });
  const bank = await saveCashAccount(db, { businessId: 'B', name: 'Bank', kind: 'bank' });
  await transferCash(db, { businessId: 'B', fromAccountId: till, toAccountId: bank, amountMinor: 7500 });

  const accounts = await listCashAccounts(db, 'B');
  const total = accounts.reduce((s, a) => s + a.balanceMinor, 0);
  assert.equal(total, 20000, 'a transfer must not create or destroy money');
  assert.equal(accounts.find((a) => a.id === till)!.balanceMinor, 12500);
  assert.equal(accounts.find((a) => a.id === bank)!.balanceMinor, 7500);
});

test('transferring to the same account is refused', async () => {
  const { db } = shop();
  const a = await saveCashAccount(db, { businessId: 'B', name: 'Till' });
  await assert.rejects(() => transferCash(db, { businessId: 'B', fromAccountId: a, toAccountId: a, amountMinor: 100 }));
});

test('movements are listed newest first', async () => {
  const { db } = shop();
  const id = await saveCashAccount(db, { businessId: 'B', name: 'Till' });
  for (const amt of [100, 200, 300]) await recordCashMovement(db, { businessId: 'B', accountId: id, direction: 'in', amountMinor: amt, reason: `r${amt}` });
  const rows = await listCashMovements(db, id);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].amountMinor, 300);
});

test('a service can be retired but never deleted, so old bills still add up', async () => {
  const { db, sqlite } = shop();
  const s = await saveService(db, { businessId: 'B', name: 'Haircut', priceMinor: 50000 });
  assert.equal((await listServices(db, 'B')).length, 1);

  await retireService(db, s.id);
  const after = await listServices(db, 'B');
  assert.equal(after.length, 1, 'the row must survive');
  assert.equal(after[0].active, false);

  const count = sqlite.prepare('SELECT COUNT(*) c FROM service').get() as { c: number };
  assert.equal(count.c, 1);
});

test('distributor headroom subtracts what they already owe', async () => {
  const { db, sqlite } = shop();
  const d = await saveDistributor(db, { businessId: 'B', name: 'Wholesale Co', creditLimitMinor: 100000 });
  assert.equal(await distributorHeadroom(db, d.id), 100000);

  const ts = new Date().toISOString();
  sqlite.prepare(`INSERT INTO customer (id,business_id,name,created_at,updated_at) VALUES (?,?,?,?,?)`).run(d.id, 'B', 'Wholesale Co', ts, ts);
  sqlite.prepare(`INSERT INTO sale (id,business_id,customer_id,number,subtotal_minor,discount_minor,vat_minor,total_minor,paid_minor,due_minor,status,created_at,updated_at)
                  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('s1','B',d.id,'AR-1',60000,0,0,60000,0,60000,'credit',ts,ts);

  assert.equal(await distributorHeadroom(db, d.id), 40000);
});

test('an approval starts pending and can be decided once', async () => {
  const { db } = shop();
  const id = await requestApproval(db, { businessId: 'B', kind: 'discount', amountMinor: 5000, summary: '10% off bulk' });
  assert.equal((await listApprovals(db, 'B')).length, 1);

  await decideApproval(db, id, 'approved', 'Owner');
  assert.equal((await listApprovals(db, 'B', 'pending')).length, 0);
  const [decided] = await listApprovals(db, 'B', 'approved');
  assert.equal(decided.decidedBy, 'Owner');
  assert.ok(decided.decidedAt);
});

test('staff permissions round-trip and default to absent', async () => {
  const { db } = shop();
  const before = await listStaffPermissions(db, 'st1');
  assert.deepEqual(before, {});
  await setStaffPermission(db, 'st1', 'void_sale', true);
  await setStaffPermission(db, 'st1', 'void_sale', false);
  await setStaffPermission(db, 'st1', 'give_discount', true);
  const after = await listStaffPermissions(db, 'st1');
  assert.equal(after.void_sale, false, 'a second grant must overwrite, not duplicate');
  assert.equal(after.give_discount, true);
});

test('places register shops and vans without duplicating on rename', async () => {
  const { db } = shop();
  await savePlace(db, { businessId: 'B', name: 'Main shop' });
  await savePlace(db, { businessId: 'B', name: 'Van 1', kind: 'van' });
  const places = await listPlaces(db, 'B');
  assert.equal(places.length, 2);
  await savePlace(db, { businessId: 'B', name: 'Main shop (renamed)', id: places[0].id });
  const after = await listPlaces(db, 'B');
  assert.equal(after.length, 2, 'renaming must not insert a row');
});

test('diagnostics reports a real integrity result and schema version', async () => {
  const { db } = shop();
  const d = await runDiagnostics(db, 'B');
  assert.equal(d.integrity, 'ok');
  // The raw SQL here does not record meta.schema_version the way
  // runMigrations does, so this asserts the reader is wired to the table
  // rather than asserting a number.
  assert.equal(typeof d.schemaVersion, 'number');
  assert.ok(d.tables >= 40, `expected the full schema, saw ${d.tables}`);
  assert.equal(d.counts.product, 0);
});
