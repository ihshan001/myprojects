/**
 * The catalogue overview.
 *
 * Two things here are easy to get wrong and expensive when wrong: a margin
 * computed from a zero price (NaN, or a false 100%), and "low stock" counting
 * items that do not track stock at all.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import { catalogueOverview } from '../.test-build/db/repositories/operations.js';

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
  return { s, db: adapter(s), ts };
}


function addProduct(s: DatabaseSync, o: {
  id: string; name: string; price: number; cost: number; stock?: number; low?: number;
  track?: number; categoryId?: string | null; sku?: string | null; barcode?: string | null; deleted?: boolean;
}) {
  const ts = new Date().toISOString();
  s.prepare(`INSERT INTO product (id,business_id,name,price_minor,cost_minor,stock_milli,low_stock_milli,
      track_stock,category_id,sku,barcode,deleted_at,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    o.id, 'B', o.name, o.price, o.cost, o.stock ?? 0, o.low ?? 5000,
    o.track ?? 1, o.categoryId ?? null, o.sku ?? null, o.barcode ?? null,
    o.deleted ? ts : null, ts, ts,
  );
}

test('margin is a percentage of the selling price', async () => {
  const { db, s } = shop();
  addProduct(s, { id: 'P1', name: 'Rice', price: 10000, cost: 7000 });
  const [row] = await catalogueOverview(db, 'B');
  assert.equal(row.marginBp, 3000, '30% margin in basis points');
});

test('a zero price gives zero margin, not NaN or a false 100%', async () => {
  const { db, s } = shop();
  addProduct(s, { id: 'P1', name: 'Freebie', price: 0, cost: 500 });
  const [row] = await catalogueOverview(db, 'B');
  assert.equal(row.marginBp, 0);
  assert.ok(Number.isFinite(row.marginBp));
});

test('selling below cost gives a negative margin, not an absolute value', async () => {
  const { db, s } = shop();
  addProduct(s, { id: 'P1', name: 'Loss leader', price: 1000, cost: 1500 });
  const [row] = await catalogueOverview(db, 'B');
  assert.equal(row.marginBp, -5000, 'losing 50% must read as -50%');
});

test('low stock counts only items that track stock', async () => {
  const { db, s } = shop();
  addProduct(s, { id: 'P1', name: 'Tracked, empty', price: 100, cost: 50, stock: 0, low: 5000, track: 1 });
  addProduct(s, { id: 'P2', name: 'Service, untracked', price: 100, cost: 0, stock: 0, low: 5000, track: 0 });
  const rows = await catalogueOverview(db, 'B', { onlyLow: true });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Tracked, empty');
});

test('an item exactly at its threshold counts as low', async () => {
  const { db, s } = shop();
  addProduct(s, { id: 'P1', name: 'At threshold', price: 100, cost: 50, stock: 5000, low: 5000 });
  assert.equal((await catalogueOverview(db, 'B', { onlyLow: true })).length, 1);
});

test('one unit above the threshold is not low', async () => {
  const { db, s } = shop();
  addProduct(s, { id: 'P1', name: 'Just above', price: 100, cost: 50, stock: 5001, low: 5000 });
  assert.equal((await catalogueOverview(db, 'B', { onlyLow: true })).length, 0);
});

test('deleted products are excluded', async () => {
  const { db, s } = shop();
  addProduct(s, { id: 'P1', name: 'Gone', price: 100, cost: 50, deleted: true });
  assert.equal((await catalogueOverview(db, 'B')).length, 0);
});

test('search matches name, sku and barcode', async () => {
  const { db, s } = shop();
  addProduct(s, { id: 'P1', name: 'Samba Rice', price: 100, cost: 50, sku: 'RIC-500', barcode: '4791234' });
  assert.equal((await catalogueOverview(db, 'B', { search: 'samba' })).length, 1);
  assert.equal((await catalogueOverview(db, 'B', { search: 'ric-500' })).length, 1);
  assert.equal((await catalogueOverview(db, 'B', { search: '4791234' })).length, 1);
  assert.equal((await catalogueOverview(db, 'B', { search: 'nothing' })).length, 0);
});

test('the category name is joined in, and a product without one still lists', async () => {
  const { db, s, ts } = shop();
  s.prepare('INSERT INTO category (id,business_id,name,sort_order,active,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
    .run('C1', 'B', 'Groceries', 0, 1, ts, ts);
  addProduct(s, { id: 'P1', name: 'Rice', price: 100, cost: 50, categoryId: 'C1' });
  addProduct(s, { id: 'P2', name: 'Loose', price: 100, cost: 50 });
  const rows = await catalogueOverview(db, 'B');
  assert.equal(rows.find((r) => r.id === 'P1')?.categoryName, 'Groceries');
  assert.equal(rows.find((r) => r.id === 'P2')?.categoryName, null);
});

test('another shop cannot see these products', async () => {
  const { db, s, ts } = shop();
  s.prepare('INSERT INTO business (id,name,created_at,updated_at) VALUES (?,?,?,?)').run('B2', 'Other', ts, ts);
  addProduct(s, { id: 'P1', name: 'Mine', price: 100, cost: 50 });
  assert.equal((await catalogueOverview(db, 'B2')).length, 0);
});
