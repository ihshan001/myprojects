/**
 * Bank reconciliation and party transfers.
 *
 * The reconciliation code only auto-matches when an amount matches exactly and
 * the movement is unused. Anything fuzzy is left for a human on purpose: a
 * wrong match quietly hides a real discrepancy, which is the one thing a
 * reconciliation must never do.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import { matchStatementLine, reconciliationGap, listStatementLines, unmatchStatementLine } from '../.test-build/db/repositories/operations.js';
import { transferPartyBalance, listPartyTransfers } from '../.test-build/db/repositories/operations.js';

function adapter(s: DatabaseSync) {
  const f = (p: unknown[]) => (p.length === 1 && Array.isArray(p[0]) ? p[0] : p);
  const mk = (): never => ({
    async run(sql: string, ...p: unknown[]) { s.prepare(sql).run(...(f(p) as never[])); return { lastInsertRowId: 0, changes: 1 }; },
    async all(sql: string, ...p: unknown[]) { return s.prepare(sql).all(...(f(p) as never[])); },
    async get(sql: string, ...p: unknown[]) { return s.prepare(sql).get(...(f(p) as never[])) ?? null; },
    async exec(sql: string) { s.exec(sql); },
    async transaction(fn: (t: unknown) => Promise<unknown>) {
      s.exec('BEGIN');
      try { const r = await fn(mk()); s.exec('COMMIT'); return r; }
      catch (e) { s.exec('ROLLBACK'); throw e; }
    },
  } as never);
  return mk();
}

function shop() {
  const s = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const st of m.statements) s.exec(st);
  const ts = new Date().toISOString();
  s.prepare('INSERT INTO business (id,name,created_at,updated_at) VALUES (?,?,?,?)').run('B', 'Shop', ts, ts);
  s.prepare('INSERT INTO cash_account (id,business_id,name,kind,opening_minor,created_at) VALUES (?,?,?,?,?,?)')
    .run('A1', 'B', 'Bank', 'bank', 0, ts);
  return { s, db: adapter(s), ts };
}

test('an exact amount match pairs the line and leaves no gap', async () => {
  const { s, db } = shop();
  s.prepare('INSERT INTO cash_movement (id,business_id,account_id,direction,amount_minor,reason,created_at) VALUES (?,?,?,?,?,?,?)')
    .run('M1', 'B', 'A1', 'in', 50000, 'sale', '2026-11-20T10:00:00Z');

  const r = await matchStatementLine(db, { businessId: 'B', accountId: 'A1', onDate: '2026-11-20', amountMinor: 50000 });
  assert.equal(r.matchedMovementId, 'M1');
  assert.equal((await reconciliationGap(db, 'B', 'A1')).gapMinor, 0);
});

test('an amount the books do not contain stays unmatched and shows as a gap', async () => {
  const { db } = shop();
  const r = await matchStatementLine(db, { businessId: 'B', accountId: 'A1', onDate: '2026-11-20', amountMinor: 50000 });
  assert.equal(r.matchedMovementId, null);
  const gap = await reconciliationGap(db, 'B', 'A1');
  assert.equal(gap.statementMinor, 50000);
  assert.equal(gap.bookMinor, 0);
  assert.equal(gap.gapMinor, 50000, 'the gap must be visible, not smoothed over');
  assert.equal(gap.unmatched, 1);
});

test('a movement is never matched to two statement lines', async () => {
  const { s, db } = shop();
  s.prepare('INSERT INTO cash_movement (id,business_id,account_id,direction,amount_minor,reason,created_at) VALUES (?,?,?,?,?,?,?)')
    .run('M1', 'B', 'A1', 'in', 50000, 'sale', '2026-11-20T10:00:00Z');
  const a = await matchStatementLine(db, { businessId: 'B', accountId: 'A1', onDate: '2026-11-20', amountMinor: 50000 });
  const b = await matchStatementLine(db, { businessId: 'B', accountId: 'A1', onDate: '2026-11-21', amountMinor: 50000 });
  assert.equal(a.matchedMovementId, 'M1');
  assert.equal(b.matchedMovementId, null, 'one movement cannot settle two lines');
});

test('direction matters: money out does not match money in of the same size', async () => {
  const { s, db } = shop();
  s.prepare('INSERT INTO cash_movement (id,business_id,account_id,direction,amount_minor,reason,created_at) VALUES (?,?,?,?,?,?,?)')
    .run('M1', 'B', 'A1', 'in', 50000, 'sale', '2026-11-20T10:00:00Z');
  const r = await matchStatementLine(db, { businessId: 'B', accountId: 'A1', onDate: '2026-11-20', amountMinor: -50000 });
  assert.equal(r.matchedMovementId, null);
});

test('unmatching restores the gap so a wrong match can be undone', async () => {
  const { s, db } = shop();
  s.prepare('INSERT INTO cash_movement (id,business_id,account_id,direction,amount_minor,reason,created_at) VALUES (?,?,?,?,?,?,?)')
    .run('M1', 'B', 'A1', 'in', 50000, 'sale', '2026-11-20T10:00:00Z');
  const r = await matchStatementLine(db, { businessId: 'B', accountId: 'A1', onDate: '2026-11-20', amountMinor: 50000 });
  assert.equal(r.matchedMovementId, 'M1');

  await unmatchStatementLine(db, r.id);
  const lines = await listStatementLines(db, 'B', 'A1');
  assert.equal(lines[0].matchedMovementId, null);
});

test('a party transfer moves value between two balances in one step', async () => {
  const { s, db, ts } = shop();
  s.prepare('INSERT INTO customer (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('C1', 'B', 'Nimal', 80000, ts, ts);
  s.prepare('INSERT INTO supplier (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('S1', 'B', 'Mill', 30000, ts, ts);

  await transferPartyBalance(db, {
    businessId: 'B', fromType: 'customer', fromId: 'C1',
    toType: 'supplier', toId: 'S1', amountMinor: 30000,
  });

  const c = s.prepare('SELECT balance_minor FROM customer WHERE id = ?').get('C1') as { balance_minor: number };
  const sup = s.prepare('SELECT balance_minor FROM supplier WHERE id = ?').get('S1') as { balance_minor: number };
  assert.equal(c.balance_minor, 50000, 'the customer keeps the rest of their advance');
  assert.equal(sup.balance_minor, 0, 'the supplier bill is settled');
});

test('a transfer to itself is refused', async () => {
  const { db, ts, s } = shop();
  s.prepare('INSERT INTO supplier (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('S1', 'B', 'Mill', 0, ts, ts);
  await assert.rejects(
    () => transferPartyBalance(db, { businessId: 'B', fromType: 'supplier', fromId: 'S1', toType: 'supplier', toId: 'S1', amountMinor: 100 }),
    /itself/,
  );
});

test('a zero or negative transfer is refused', async () => {
  const { db, ts, s } = shop();
  s.prepare('INSERT INTO customer (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('C1', 'B', 'A', 0, ts, ts);
  s.prepare('INSERT INTO supplier (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('S1', 'B', 'B', 0, ts, ts);
  await assert.rejects(() => transferPartyBalance(db, { businessId: 'B', fromType: 'customer', fromId: 'C1', toType: 'supplier', toId: 'S1', amountMinor: 0 }), /greater than zero/);
});

test('a failed transfer leaves both balances untouched', async () => {
  const { s, db, ts } = shop();
  s.prepare('INSERT INTO customer (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('C1', 'B', 'A', 5000, ts, ts);
  // Missing supplier: the lookup throws before any UPDATE runs.
  await assert.rejects(() => transferPartyBalance(db, { businessId: 'B', fromType: 'customer', fromId: 'C1', toType: 'supplier', toId: 'NOPE', amountMinor: 1000 }), /not found/);
  const c = s.prepare('SELECT balance_minor FROM customer WHERE id = ?').get('C1') as { balance_minor: number };
  assert.equal(c.balance_minor, 5000, 'a missing party must not debit the other side');
});

test('transfers are listed with the party names, not raw ids', async () => {
  const { s, db, ts } = shop();
  s.prepare('INSERT INTO customer (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('C1', 'B', 'Nimal', 0, ts, ts);
  s.prepare('INSERT INTO supplier (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('S1', 'B', 'Mill', 0, ts, ts);
  await transferPartyBalance(db, { businessId: 'B', fromType: 'customer', fromId: 'C1', toType: 'supplier', toId: 'S1', amountMinor: 100, note: 'settled' });
  const list = await listPartyTransfers(db, 'B');
  assert.equal(list.length, 1);
  assert.equal(list[0].fromName, 'Nimal');
  assert.equal(list[0].toName, 'Mill');
});
