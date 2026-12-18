/**
 * Trial balance and year-end. The dangerous failure is a trial balance that
 * looks fine while debits and credits differ, or a profit figure that double
 * counts purchases.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import { closeYearSummary, partyBalances, trialBalance } from '../.test-build/db/repositories/operations.js';

function adapter(s: DatabaseSync) {
  const f = (p: unknown[]) => (p.length === 1 && Array.isArray(p[0]) ? p[0] : p);
  return {
    async run(sql: string, ...p: unknown[]) { s.prepare(sql).run(...(f(p) as never[])); return { lastInsertRowId: 0, changes: 1 }; },
    async all(sql: string, ...p: unknown[]) { return s.prepare(sql).all(...(f(p) as never[])); },
    async get(sql: string, ...p: unknown[]) { return s.prepare(sql).get(...(f(p) as never[])) ?? null; },
    async exec(sql: string) { s.exec(sql); },
    async transaction(fn: (t: unknown) => Promise<unknown>) { return fn(adapter(s)); },
  } as never;
}

function db() {
  const s = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const st of m.statements) s.exec(st);
  const ts = new Date().toISOString();
  s.prepare('INSERT INTO business (id,name,created_at,updated_at) VALUES (?,?,?,?)').run('B', 'Shop', ts, ts);
  return { s, db: adapter(s) };
}

function journal(s: DatabaseSync, day: string, account: string, debit: number, credit: number) {
  s.prepare(`INSERT INTO journal_entry (id,business_id,day,memo,debit_minor,credit_minor,account,created_at)
             VALUES (?,?,?,?,?,?,?,?)`).run(`j${Math.random()}`, 'B', day, null, debit, credit, account, day);
}

test('a balanced journal reports balanced', async () => {
  const { s, db: d } = db();
  journal(s, '2026-01-10', 'Cash', 100000, 0);
  journal(s, '2026-01-10', 'Sales', 0, 100000);
  const tb = await trialBalance(d, 'B', '2026-01-01', '2026-12-31');
  assert.equal(tb.totalDebit, 100000);
  assert.equal(tb.totalCredit, 100000);
  assert.equal(tb.balanced, true);
  assert.equal(tb.rows.length, 2);
});

test('an unbalanced journal is reported as unbalanced, not hidden', async () => {
  const { s, db: d } = db();
  journal(s, '2026-01-10', 'Cash', 100000, 0);
  journal(s, '2026-01-10', 'Sales', 0, 90000); // 100 rupees has gone missing
  const tb = await trialBalance(d, 'B', '2026-01-01', '2026-12-31');
  assert.equal(tb.balanced, false);
  assert.equal(tb.totalDebit - tb.totalCredit, 10000);
});

test('the date range excludes entries outside it', async () => {
  const { s, db: d } = db();
  journal(s, '2025-12-31', 'Cash', 50000, 0);
  journal(s, '2026-01-01', 'Cash', 10000, 0);
  const tb = await trialBalance(d, 'B', '2026-01-01', '2026-12-31');
  assert.equal(tb.totalDebit, 10000);
});

test('year-end sums sales and expenses for that year only', async () => {
  const { s, db: d } = db();
  const ts = (day: string) => `${day}T10:00:00.000Z`;
  s.prepare(`INSERT INTO sale (id,business_id,number,subtotal_minor,discount_minor,vat_minor,total_minor,paid_minor,due_minor,status,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run('s1','B','AR-1',100000,0,15000,100000,100000,0,'paid',ts('2026-03-01'),ts('2026-03-01'));
  s.prepare(`INSERT INTO sale (id,business_id,number,subtotal_minor,discount_minor,vat_minor,total_minor,paid_minor,due_minor,status,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run('s2','B','AR-2',50000,0,7500,50000,50000,0,'paid',ts('2025-03-01'),ts('2025-03-01'));
  s.prepare(`INSERT INTO expense (id,business_id,category,amount_minor,expense_date,created_at)
             VALUES (?,?,?,?,?,?)`).run('e1','B','Rent',20000,'2026-02-01',ts('2026-02-01'));

  const y = await closeYearSummary(d, 'B', 2026);
  assert.equal(y.salesMinor, 100000, 'last year must not leak into this year');
  assert.equal(y.salesCount, 1);
  assert.equal(y.expensesMinor, 20000);
  assert.equal(y.profitMinor, 80000);
  assert.equal(y.vatCollectedMinor, 15000);
});

test('a voided sale is not counted as revenue', async () => {
  const { s, db: d } = db();
  const ts = '2026-04-01T09:00:00.000Z';
  s.prepare(`INSERT INTO sale (id,business_id,number,subtotal_minor,discount_minor,vat_minor,total_minor,paid_minor,due_minor,status,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run('s1','B','AR-1',99900,0,0,99900,0,99900,'void',ts,ts);
  const y = await closeYearSummary(d, 'B', 2026);
  assert.equal(y.salesMinor, 0);
  assert.equal(y.salesCount, 0);
});

test('party balances show both sides and ignore soft-deleted parties', async () => {
  const { s, db: d } = db();
  const ts = '2026-01-01T00:00:00.000Z';
  s.prepare('INSERT INTO customer (id,business_id,name,deleted_at,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('c1','B','Regular',null,ts,ts);
  s.prepare('INSERT INTO customer (id,business_id,name,deleted_at,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('c2','B','Removed',ts,ts,ts);
  s.prepare(`INSERT INTO sale (id,business_id,customer_id,number,subtotal_minor,discount_minor,vat_minor,total_minor,paid_minor,due_minor,status,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('s1','B','c1','AR-1',50000,0,0,50000,20000,30000,'credit',ts,ts);
  s.prepare('INSERT INTO supplier (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('sup1','B','Mill',70000,ts,ts);

  const rows = await partyBalances(d, 'B');
  assert.equal(rows.filter((r) => r.name === 'Removed').length, 0, 'a deleted customer must not appear');
  const customer = rows.find((r) => r.name === 'Regular')!;
  assert.equal(customer.owedToYouMinor, 30000);
  const supplier = rows.find((r) => r.name === 'Mill')!;
  assert.equal(supplier.youOweMinor, 70000);
});
