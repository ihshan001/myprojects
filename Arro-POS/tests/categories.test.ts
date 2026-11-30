/**
 * Categories.
 *
 * They could be selected on a product from the first release, but nothing ever
 * created one, so the picker was permanently empty. These tests guard the
 * behaviour that a shopkeeper will rely on: no duplicate names, and deleting a
 * category must never take its products with it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import {
  deleteCategory, listCategories, reorderCategory, saveCategory,
} from '../.test-build/db/repositories/operations.js';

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

test('a new shop starts with no categories, which is why the picker looked broken', async () => {
  const { db } = shop();
  assert.deepEqual(await listCategories(db, 'B'), []);
});

test('creating a category makes it appear in the list', async () => {
  const { db } = shop();
  await saveCategory(db, { businessId: 'B', name: 'Groceries' });
  const list = await listCategories(db, 'B');
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Groceries');
});

test('the same name twice is refused regardless of case', async () => {
  const { db } = shop();
  await saveCategory(db, { businessId: 'B', name: 'Groceries' });
  await assert.rejects(() => saveCategory(db, { businessId: 'B', name: 'groceries' }), /already exists/);
});

test('a blank name is refused', async () => {
  const { db } = shop();
  await assert.rejects(() => saveCategory(db, { businessId: 'B', name: '   ' }), /needs a name/);
});

test('renaming keeps the same id so products stay attached', async () => {
  const { db, s, ts } = shop();
  const id = await saveCategory(db, { businessId: 'B', name: 'Grocery' });
  s.prepare(`INSERT INTO product (id,business_id,name,price_minor,cost_minor,stock_milli,track_stock,category_id,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?)`).run('P1', 'B', 'Rice', 100, 50, 1000, 1, id, ts, ts);
  await saveCategory(db, { id, businessId: 'B', name: 'Groceries' });
  const p = s.prepare('SELECT category_id FROM product WHERE id = ?').get('P1') as { category_id: string };
  assert.equal(p.category_id, id);
  assert.equal((await listCategories(db, 'B'))[0].name, 'Groceries');
});

test('renaming to the name it already has is allowed', async () => {
  const { db } = shop();
  const id = await saveCategory(db, { businessId: 'B', name: 'Groceries' });
  await saveCategory(db, { id, businessId: 'B', name: 'Groceries' });
  assert.equal((await listCategories(db, 'B')).length, 1);
});

test('deleting a category detaches its products instead of deleting them', async () => {
  const { db, s, ts } = shop();
  const id = await saveCategory(db, { businessId: 'B', name: 'Groceries' });
  s.prepare(`INSERT INTO product (id,business_id,name,price_minor,cost_minor,stock_milli,track_stock,category_id,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?)`).run('P1', 'B', 'Rice', 100, 50, 1000, 1, id, ts, ts);

  const r = await deleteCategory(db, id);
  assert.equal(r.detached, 1);

  const still = s.prepare('SELECT id, category_id FROM product WHERE id = ?').get('P1') as
    { id: string; category_id: string | null };
  assert.ok(still, 'the product must survive');
  assert.equal(still.category_id, null, 'and be detached, not orphaned to a dead id');
});

test('the product count is reported before anyone deletes', async () => {
  const { db, s, ts } = shop();
  const id = await saveCategory(db, { businessId: 'B', name: 'Groceries' });
  for (const p of ['P1', 'P2']) {
    s.prepare(`INSERT INTO product (id,business_id,name,price_minor,cost_minor,stock_milli,track_stock,category_id,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?)`).run(p, 'B', p, 100, 50, 1000, 1, id, ts, ts);
  }
  assert.equal((await listCategories(db, 'B'))[0].productCount, 2);
});

test('sorting puts categories in the shopkeeper-chosen order', async () => {
  const { db } = shop();
  const a = await saveCategory(db, { businessId: 'B', name: 'Aaa', sortOrder: 5 });
  await saveCategory(db, { businessId: 'B', name: 'Zzz', sortOrder: 1 });
  await reorderCategory(db, a, 0);
  const names = (await listCategories(db, 'B')).map((c) => c.name);
  assert.deepEqual(names, ['Aaa', 'Zzz']);
});

test('categories in another shop are not visible', async () => {
  const { db, s, ts } = shop();
  s.prepare('INSERT INTO business (id,name,created_at,updated_at) VALUES (?,?,?,?)').run('B2', 'Other', ts, ts);
  await saveCategory(db, { businessId: 'B', name: 'Mine' });
  await saveCategory(db, { businessId: 'B2', name: 'Theirs' });
  const mine = await listCategories(db, 'B');
  assert.equal(mine.length, 1);
  assert.equal(mine[0].name, 'Mine');
});
