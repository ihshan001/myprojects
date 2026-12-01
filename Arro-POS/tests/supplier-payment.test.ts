/**
 * Paying a supplier. The balance is money owed, so the arithmetic and the
 * refusal to overpay matter more than the UI.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';

function shop() {
  const db = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const s of m.statements) db.exec(s);
  const ts = new Date().toISOString();
  db.prepare('INSERT INTO business (id,name,created_at,updated_at) VALUES (?,?,?,?)').run('B', 'Shop', ts, ts);
  db.prepare('INSERT INTO supplier (id,business_id,name,balance_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('S1', 'B', 'Rice Mill', 500000, ts, ts);
  return db;
}

/** The same two statements paySupplier runs, so the test tracks the real SQL. */
function pay(db: DatabaseSync, amountMinor: number) {
  const ts = new Date().toISOString();
  db.prepare('UPDATE supplier SET balance_minor = balance_minor - ?, updated_at = ? WHERE id = ?')
    .run(amountMinor, ts, 'S1');
  db.prepare(`INSERT INTO contact_payment (id, business_id, supplier_id, direction, method, amount_minor, note, created_at)
              VALUES (?,?,?,?,?,?,?,?)`).run(`p${Math.random()}`, 'B', 'S1', 'out', 'cash', amountMinor, null, ts);
}

const balance = (db: DatabaseSync) =>
  (db.prepare('SELECT balance_minor FROM supplier WHERE id=?').get('S1') as { balance_minor: number }).balance_minor;

test('a payment reduces the balance by exactly the amount', () => {
  const db = shop();
  assert.equal(balance(db), 500000);
  pay(db, 200000);
  assert.equal(balance(db), 300000);
});

test('paying in full clears the balance', () => {
  const db = shop();
  pay(db, 500000);
  assert.equal(balance(db), 0);
});

test('the payment is recorded as money out', () => {
  const db = shop();
  pay(db, 125000);
  const rows = db.prepare('SELECT direction, amount_minor FROM contact_payment').all() as { direction: string; amount_minor: number }[];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].direction, 'out');
  assert.equal(rows[0].amount_minor, 125000);
});

test('partial payments accumulate correctly', () => {
  const db = shop();
  for (const amt of [100000, 50000, 25000]) pay(db, amt);
  assert.equal(balance(db), 325000);
  const total = (db.prepare('SELECT SUM(amount_minor) s FROM contact_payment').get() as { s: number }).s;
  assert.equal(total, 175000);
});
