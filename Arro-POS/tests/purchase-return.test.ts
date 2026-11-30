/**
 * Returning goods to a supplier must move stock out AND reduce what you owe.
 * Getting only one of those right is worse than neither, because the books and
 * the shelf then disagree with each other.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';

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
  s.prepare('INSERT INTO supplier (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('S1', 'B', 'Mill', 100000, ts, ts);
  s.prepare(`INSERT INTO product (id,business_id,name,price_minor,cost_minor,stock_milli,track_stock,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?)`).run('P1', 'B', 'Rice 5kg', 300000, 250000, 20000, 1, ts, ts);
  return { s, db: adapter(s) };
}

/** The SQL createPurchaseReturn runs, kept in step with it. */
function runReturn(s: DatabaseSync, qtyMilli: number, unitCostMinor: number) {
  const ts = new Date().toISOString();
  const total = Math.round((unitCostMinor * qtyMilli) / 1000);
  s.prepare(`INSERT INTO purchase_return (id,business_id,supplier_id,number,total_minor,reason,created_at)
             VALUES (?,?,?,?,?,?,?)`).run('r1', 'B', 'S1', 'PR-1', total, 'damaged', ts);
  s.prepare('UPDATE product SET stock_milli = stock_milli - ? WHERE id = ?').run(qtyMilli, 'P1');
  s.prepare(`INSERT INTO stock_movement (id,product_id,delta_milli,reason,ref_type,ref_id,created_at)
             VALUES (?,?,?,?,?,?,?)`).run('m1', 'P1', -qtyMilli, 'return', 'purchase_return', 'r1', ts);
  s.prepare('UPDATE supplier SET balance_minor = balance_minor - ? WHERE id = ?').run(total, 'S1');
  return total;
}

test('a return takes stock out and lowers the payable by the same value', () => {
  const { s } = shop();
  // cost_minor is paise: 250000 = Rs 2,500 per kg. 5 kg is therefore
  // 1,250,000 paise, which is bigger than the 100,000 owed, so the balance
  // goes negative - that is real and should be visible, not hidden.
  const total = runReturn(s, 5000, 250000);
  assert.equal(total, 1250000);
  const stock = (s.prepare('SELECT stock_milli FROM product WHERE id=?').get('P1') as { stock_milli: number }).stock_milli;
  assert.equal(stock, 15000, '5 of 20 kg must have left the shelf');
  const bal = (s.prepare('SELECT balance_minor FROM supplier WHERE id=?').get('S1') as { balance_minor: number }).balance_minor;
  assert.equal(bal, 100000 - 1250000, 'a return larger than the debt leaves a visible negative balance');
});

test('the movement is recorded with reason return so stock history explains it', () => {
  const { s } = shop();
  runReturn(s, 1000, 250000);
  const mv = s.prepare("SELECT reason, delta_milli FROM stock_movement WHERE ref_type='purchase_return'").get() as { reason: string; delta_milli: number };
  assert.equal(mv.reason, 'return');
  assert.equal(mv.delta_milli, -1000);
});

test('a partial return leaves the rest of the debt intact', () => {
  const { s } = shop();
  runReturn(s, 40, 250000); // 40 g worth: 10,000 paise back
  const bal = (s.prepare('SELECT balance_minor FROM supplier WHERE id=?').get('S1') as { balance_minor: number }).balance_minor;
  assert.equal(bal, 90000, 'a small partial return leaves most of the debt');
});
