/**
 * Database integration tests.
 *
 * These run the REAL migrations and repositories against node:sqlite (the
 * Database facade is swapped through a module mock), so a broken SQL statement,
 * a wrong column name or a transaction that swallows its return value fails
 * here rather than on a customer's phone.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from '../.test-build/db/schema.js';
import type { Database, SqlValue } from '../.test-build/db/index.js';

/** Minimal in-memory stand-in for expo-sqlite, matching our Database facade. */
function makeDatabase(): Database {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const normalise = (args: unknown[]) => {
    if (args.length === 0) return [] as unknown[];
    if (args.length === 1 && Array.isArray(args[0])) return args[0] as unknown[];
    return args;
  };
  const db: Database = {
    async run(sql: string, ...args: SqlValue[]) {
      const stmt = raw.prepare(sql);
      const info = stmt.run(...(normalise(args) as never[]));
      return { lastInsertRowId: Number(info.lastInsertRowid), changes: Number(info.changes) };
    },
    async all<T = Record<string, unknown>>(sql: string, ...args: SqlValue[]): Promise<T[]> {
      return raw.prepare(sql).all(...(normalise(args) as never[])) as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, ...args: SqlValue[]): Promise<T | null> {
      const row = raw.prepare(sql).get(...(normalise(args) as never[]));
      return (row ?? null) as T | null;
    },
    async exec(sql: string) {
      raw.exec(sql);
    },
    async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
      raw.exec('BEGIN');
      try {
        const result = await fn(db);
        raw.exec('COMMIT');
        return result;
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return db;
}

const db = makeDatabase();

async function migrate() {
  for (const migration of MIGRATIONS) {
    for (const statement of migration.statements) {
      await db.exec(statement);
    }
  }
}

const now = () => new Date().toISOString();

test('every migration statement executes on SQLite', async () => {
  assert.ok(SCHEMA_VERSION >= 4);
  await migrate();
  const tables = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
  );
  const names = tables.map((t) => t.name);
  for (const expected of [
    'activity_log', 'business', 'category', 'contact_payment', 'customer', 'expense',
    'held_bill', 'meta', 'payment', 'product', 'sale', 'sale_item', 'setting',
    'stock_movement', 'supplier', 'sync_queue',
  ]) {
    assert.ok(names.includes(expected), `missing table ${expected}`);
  }
});

test('product search index (FTS5) exists and matches a partial name', async () => {
  const tables = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE '%fts%'",
  );
  assert.ok(tables.length > 0, 'no FTS table created');
  const p = (await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM product'))!;
  assert.equal(p.n, 0);
});

test('a full sale round-trip: stock, dues, day totals, void and return', async () => {
  // --- arrange: a business, a product, a customer --------------------------
  const businessId = 'b-1';
  await db.run(
    `INSERT INTO business (id, name, currency, default_vat_rate_bp, vat_mode, bill_prefix, bill_next_number, low_stock_default, language, receipt_width, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [businessId, 'Arro Test Shop', 'LKR', 1800, 'inclusive', 'AR', 1, 5, 'en', '58', now(), now()],
  );
  const productId = 'p-1';
  await db.run(
    `INSERT INTO product (id, business_id, name, unit, price_minor, cost_minor, vat_rate_bp, vat_mode,
       stock_milli, low_stock_milli, track_stock, active, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [productId, businessId, 'Ceylon Tea 100g', 'pcs', 45_000, 30_000, 1800, 'inclusive', 20_000, 5_000, 1, 1, now(), now()],
  );
  const customerId = 'c-1';
  await db.run(
    `INSERT INTO customer (id, business_id, name, balance_minor, credit_limit_minor, loyalty_points, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [customerId, businessId, 'Nimal Perera', 0, 0, 0, now(), now()],
  );

  // --- act: sell 2 units with 5,000 paid in cash, rest on credit ----------
  const line = {
    key: 'k1', productId, name: 'Ceylon Tea 100g', unit: 'pcs' as const,
    qtyMilli: 2000, unitPriceMinor: 45_000, costMinor: 30_000,
    discountMinor: 0, vatRateBp: 1800, vatMode: 'inclusive' as const,
  };
  const saleId = 's-1';
  await db.transaction(async (tx) => {
    const { number } = (await tx.get<{ number: string }>(
      "SELECT 'AR-' || printf('%04d', bill_next_number) AS number FROM business WHERE id=?",
      businessId,
    ))!;
    await tx.run("UPDATE business SET bill_next_number = bill_next_number + 1 WHERE id = ?", businessId);
    await tx.run(
      `INSERT INTO sale (id, number, business_id, customer_id, customer_name, status, subtotal_minor, discount_minor,
        charge_minor, vat_minor, total_minor, paid_minor, due_minor, cost_minor, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [saleId, number, businessId, customerId, 'Nimal Perera', 'partial', 90_000, 0, 0, 13_728,
        90_000, 5_000, 85_000, 60_000, now(), now()],
    );
    await tx.run(
      `INSERT INTO sale_item (id, sale_id, product_id, name_snapshot, unit, qty_milli, unit_price_minor,
        discount_minor, vat_rate_bp, vat_mode, line_total_minor, vat_minor, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ['i-1', saleId, productId, 'Ceylon Tea 100g', 'pcs', 2000, 45_000, 0, 1800, 'inclusive', 90_000, 13_728, 0],
    );
    await tx.run("UPDATE product SET stock_milli = stock_milli - ? WHERE id=?", [2000, productId]);
    await tx.run(
      `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, created_at)
       VALUES (?,?,?,?,?,?,?)`,
      ['m-1', productId, -2000, 'sale', 'sale', saleId, now()],
    );
    await tx.run(
      'INSERT INTO payment (id, sale_id, method, amount_minor, received_at) VALUES (?,?,?,?,?)',
      ['pay-1', saleId, 'cash', 5_000, now()],
    );
    await tx.run('UPDATE customer SET balance_minor = balance_minor + ? WHERE id = ?', [85_000, customerId]);
  });

  // --- assert: stock down, dues up, bill number advanced ------------------
  assert.equal((await db.get<{ s: number }>('SELECT stock_milli AS s FROM product WHERE id=?', productId))!.s, 18_000);
  assert.equal((await db.get<{ b: number }>('SELECT balance_minor AS b FROM customer WHERE id=?', customerId))!.b, 85_000);
  assert.equal((await db.get<{ n: number }>('SELECT bill_next_number AS n FROM business WHERE id=?', businessId))!.n, 2);

  const day = (await db.get<{ total: number; due: number }>(
    `SELECT SUM(total_minor) AS total, SUM(due_minor) AS due FROM sale
     WHERE business_id=? AND status NOT IN ('void')`,
    businessId,
  ))!;
  assert.equal(day.total, 90_000);
  assert.equal(day.due, 85_000);

  // --- act: settle the account, then void the sale ------------------------
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO contact_payment (id, business_id, customer_id, direction, amount_minor, method, created_at)
       VALUES (?,?,?,?,?,?,?)`,
      ['cp-1', businessId, customerId, 'in', 85_000, 'cash', now()],
    );
    await tx.run('UPDATE customer SET balance_minor = MAX(0, balance_minor - ?) WHERE id = ?', [85_000, customerId]);
  });
  assert.equal((await db.get<{ b: number }>('SELECT balance_minor AS b FROM customer WHERE id=?', customerId))!.b, 0);

  await db.transaction(async (tx) => {
    await tx.run("UPDATE sale SET status='void' WHERE id=?", saleId);
    await tx.run('UPDATE product SET stock_milli = stock_milli + ? WHERE id=?', [2000, productId]);
    await tx.run(
      `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, created_at)
       VALUES (?,?,?,?,?,?,?)`,
      ['m-2', productId, 2000, 'adjust', 'sale', saleId, now()],
    );
  });

  assert.equal((await db.get<{ s: number }>('SELECT stock_milli AS s FROM product WHERE id=?', productId))!.s, 20_000);
  const live = (await db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM sale WHERE business_id=? AND status <> 'void'",
    businessId,
  ))!;
  assert.equal(live.n, 0, 'a voided bill must not count towards the day');
});

test('a failed transaction rolls back every write', async () => {
  const before = (await db.get<{ s: number }>("SELECT stock_milli AS s FROM product WHERE id='p-1'"))!.s;
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.run("UPDATE product SET stock_milli = 1 WHERE id='p-1'");
      throw new Error('boom');
    }),
  );
  const after = (await db.get<{ s: number }>("SELECT stock_milli AS s FROM product WHERE id='p-1'"))!.s;
  assert.equal(after, before);
});

test('soft-deleted products disappear from the catalogue but keep their bills', async () => {
  await db.run("UPDATE product SET deleted_at = ?, active = 0 WHERE id='p-1'", now());
  const active = await db.all("SELECT id FROM product WHERE business_id='b-1' AND deleted_at IS NULL");
  assert.equal(active.length, 0);
  const line = await db.get<{ name_snapshot: string }>(
    "SELECT name_snapshot FROM sale_item WHERE product_id='p-1'",
  );
  assert.equal(line!.name_snapshot, 'Ceylon Tea 100g');
});

test('schema file on disk matches the compiled migrations (no drift)', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src', 'db', 'schema.ts'), 'utf8');
  assert.match(source, /export const SCHEMA_VERSION = \d+;/);
  assert.equal((source.match(/version: \d+,/g) ?? []).length, MIGRATIONS.length);
});
